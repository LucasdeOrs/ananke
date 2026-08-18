import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ContractError, DomainException } from '../domain/shared/domain-exception';
import { requestContextStorage } from './request-context';

// Translates thrown errors into the "Standard Error Response" shape from
// docs/API-specification.md: { success: false, errors: [{ code, message, field }] }.
@Catch()
export class ContractErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ContractErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, errors } = this.resolve(exception);

    response.status(status).json({ success: false, errors });
  }

  private resolve(exception: unknown): { status: number; errors: ContractError[] } {
    if (exception instanceof DomainException) {
      const status = exception.error.code.endsWith('_NOT_FOUND')
        ? HttpStatus.NOT_FOUND
        : exception.error.code.endsWith('_ALREADY_EXISTS')
          ? HttpStatus.CONFLICT
          : exception.error.code === 'AI_PROVIDER_UNAVAILABLE' || exception.error.code === 'AI_PROVIDER_REFUSAL'
            ? HttpStatus.SERVICE_UNAVAILABLE
            : HttpStatus.UNPROCESSABLE_ENTITY;
      return { status, errors: [exception.error] };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message =
        typeof body === 'string'
          ? body
          : Array.isArray((body as { message?: unknown }).message)
            ? ((body as { message: string[] }).message.join(', '))
            : ((body as { message?: string }).message ?? exception.message);

      return { status, errors: [{ code: this.codeForHttpStatus(status), message }] };
    }

    // body-parser (registered via app.useBodyParser in main.ts) rejects an
    // oversized request before Nest's own pipeline ever runs, so this
    // arrives as a plain object with `status`/`type`, not a DomainException
    // or HttpException. Handled explicitly so it maps to 413 instead of
    // falling into the generic 500 fallback below.
    if (this.isPayloadTooLarge(exception)) {
      return {
        status: HttpStatus.PAYLOAD_TOO_LARGE,
        errors: [{ code: 'PAYLOAD_TOO_LARGE', message: 'Request payload exceeds the maximum allowed size.' }],
      };
    }

    // Server-side only — never included in the JSON body returned to the
    // client, which keeps the exact shape it already had. Reads the
    // AsyncLocalStorage singleton directly (instead of the injectable
    // RequestContextService) because this filter is constructed with `new`
    // at every call site (main.ts and each e2e spec's beforeAll), not
    // through Nest's DI container — adding a constructor dependency would
    // require touching all of those call sites for no client-visible gain.
    const context = requestContextStorage.getStore();
    this.logger.error(
      JSON.stringify({
        requestId: context?.requestId,
        correlationId: context?.correlationId,
        error: exception instanceof Error ? exception.stack : String(exception),
      }),
    );
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      errors: [{ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' }],
    };
  }

  // Lets the frontend tell a request-shape problem apart from a business
  // error and from having been rate-limited (docs: distinct client handling
  // for each — e.g. a 429 should trigger a "slow down" UI, not a form error).
  private codeForHttpStatus(status: number): string {
    if (status === HttpStatus.BAD_REQUEST) {
      return 'VALIDATION_ERROR';
    }
    if (status === HttpStatus.TOO_MANY_REQUESTS) {
      return 'RATE_LIMIT_EXCEEDED';
    }
    if (status === HttpStatus.REQUEST_TIMEOUT) {
      return 'REQUEST_TIMEOUT';
    }
    return 'REQUEST_ERROR';
  }

  private isPayloadTooLarge(exception: unknown): boolean {
    if (typeof exception !== 'object' || exception === null) {
      return false;
    }
    const candidate = exception as { status?: number; type?: string };
    return candidate.status === HttpStatus.PAYLOAD_TOO_LARGE || candidate.type === 'entity.too.large';
  }
}
