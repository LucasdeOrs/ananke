import { EventEmitter } from 'node:events';
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import { LoggingInterceptor } from './logging.interceptor';
import { RequestContextService } from './request-context.service';

function buildExecutionContext(req: unknown, res: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
}

function buildCallHandler(): CallHandler {
  return { handle: () => of({}) };
}

describe('LoggingInterceptor', () => {
  it('logs a structured entry once the response finishes, including request context and duration', () => {
    const contextService = new RequestContextService();
    const interceptor = new LoggingInterceptor(contextService);
    const logSpy = jest.spyOn(interceptor['logger'], 'log').mockImplementation(() => undefined as never);

    const req = { method: 'POST', path: '/api/v1/expenses', userId: 'user-1' };
    const res = Object.assign(new EventEmitter(), { statusCode: 201 });

    contextService.run({ requestId: 'req-1', correlationId: 'corr-1' }, () => {
      interceptor.intercept(buildExecutionContext(req, res), buildCallHandler()).subscribe();
    });

    res.emit('finish');

    expect(logSpy).toHaveBeenCalledTimes(1);
    const entry = JSON.parse(logSpy.mock.calls[0][0] as string);
    expect(entry).toMatchObject({
      requestId: 'req-1',
      correlationId: 'corr-1',
      userId: 'user-1',
      method: 'POST',
      path: '/api/v1/expenses',
      statusCode: 201,
    });
    expect(typeof entry.durationMs).toBe('number');
  });

  it('still logs (with undefined ids) when called outside a request-context run()', () => {
    const contextService = new RequestContextService();
    const interceptor = new LoggingInterceptor(contextService);
    const logSpy = jest.spyOn(interceptor['logger'], 'log').mockImplementation(() => undefined as never);

    const req = { method: 'GET', path: '/api/v1/health', userId: undefined };
    const res = Object.assign(new EventEmitter(), { statusCode: 200 });

    interceptor.intercept(buildExecutionContext(req, res), buildCallHandler()).subscribe();
    res.emit('finish');

    const entry = JSON.parse(logSpy.mock.calls[0][0] as string);
    expect(entry.requestId).toBeUndefined();
    expect(entry.correlationId).toBeUndefined();
    expect(entry.statusCode).toBe(200);
  });

  it('does not log before the response finishes', () => {
    const contextService = new RequestContextService();
    const interceptor = new LoggingInterceptor(contextService);
    const logSpy = jest.spyOn(interceptor['logger'], 'log').mockImplementation(() => undefined as never);

    const req = { method: 'GET', path: '/api/v1/budgets', userId: 'user-1' };
    const res = Object.assign(new EventEmitter(), { statusCode: 200 });

    interceptor.intercept(buildExecutionContext(req, res), buildCallHandler()).subscribe();

    expect(logSpy).not.toHaveBeenCalled();
  });
});
