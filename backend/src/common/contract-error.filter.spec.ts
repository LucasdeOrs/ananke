import { ArgumentsHost, BadRequestException, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { DomainException } from '../domain/shared/domain-exception';
import { ContractErrorFilter } from './contract-error.filter';

function buildHost(): { host: ArgumentsHost; response: { status: jest.Mock; json: jest.Mock } } {
  const response = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  return { host, response };
}

describe('ContractErrorFilter', () => {
  let filter: ContractErrorFilter;

  beforeEach(() => {
    filter = new ContractErrorFilter();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('maps a *_NOT_FOUND DomainException to 404', () => {
    const { host, response } = buildHost();

    filter.catch(new DomainException({ code: 'CATEGORY_NOT_FOUND', message: 'not found', field: 'categoryId' }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      errors: [{ code: 'CATEGORY_NOT_FOUND', message: 'not found', field: 'categoryId' }],
    });
  });

  it('maps a *_ALREADY_EXISTS DomainException to 409', () => {
    const { host, response } = buildHost();

    filter.catch(new DomainException({ code: 'BUDGET_ALREADY_EXISTS', message: 'exists' }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
  });

  it.each(['AI_PROVIDER_UNAVAILABLE', 'AI_PROVIDER_REFUSAL'])('maps %s to 503', (code) => {
    const { host, response } = buildHost();

    filter.catch(new DomainException({ code, message: 'ai down' }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('maps any other DomainException code to 422', () => {
    const { host, response } = buildHost();

    filter.catch(new DomainException({ code: 'INVALID_AMOUNT', message: 'bad amount' }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('maps a ValidationPipe BadRequestException to 400 VALIDATION_ERROR, joining message arrays', () => {
    const { host, response } = buildHost();

    filter.catch(new BadRequestException({ message: ['amount must be positive', 'description is required'] }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      errors: [{ code: 'VALIDATION_ERROR', message: 'amount must be positive, description is required' }],
    });
  });

  it('maps a 429 HttpException to RATE_LIMIT_EXCEEDED', () => {
    const { host, response } = buildHost();

    filter.catch(new HttpException('Too Many Requests', HttpStatus.TOO_MANY_REQUESTS), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      errors: [{ code: 'RATE_LIMIT_EXCEEDED', message: 'Too Many Requests' }],
    });
  });

  it('maps a 408 HttpException (request timeout) to REQUEST_TIMEOUT', () => {
    const { host, response } = buildHost();

    filter.catch(new HttpException('The request took too long to complete.', HttpStatus.REQUEST_TIMEOUT), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.REQUEST_TIMEOUT);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      errors: [{ code: 'REQUEST_TIMEOUT', message: 'The request took too long to complete.' }],
    });
  });

  it('maps any other HttpException status to REQUEST_ERROR', () => {
    const { host, response } = buildHost();

    filter.catch(new HttpException('nope', HttpStatus.FORBIDDEN), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      errors: [{ code: 'REQUEST_ERROR', message: 'nope' }],
    });
  });

  it('maps a body-parser "payload too large" error to 413 PAYLOAD_TOO_LARGE', () => {
    const { host, response } = buildHost();
    const payloadTooLargeError = Object.assign(new Error('request entity too large'), {
      status: HttpStatus.PAYLOAD_TOO_LARGE,
      type: 'entity.too.large',
    });

    filter.catch(payloadTooLargeError, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.PAYLOAD_TOO_LARGE);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      errors: [{ code: 'PAYLOAD_TOO_LARGE', message: 'Request payload exceeds the maximum allowed size.' }],
    });
  });

  it('maps an unknown error (e.g. a raw Prisma/SDK error) to a generic 500 without leaking details', () => {
    const { host, response } = buildHost();

    filter.catch(new Error('duplicate key value violates unique constraint "budgets_pkey"'), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      errors: [{ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' }],
    });
    // The response body must never contain the raw exception message or stack.
    const body = response.json.mock.calls[0][0];
    expect(JSON.stringify(body)).not.toContain('budgets_pkey');
  });

  it('logs the unexpected error server-side without changing the client response', () => {
    const { host } = buildHost();
    const errorSpy = jest.spyOn(Logger.prototype, 'error');

    filter.catch(new Error('boom'), host);

    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0][0]).toContain('boom');
  });
});
