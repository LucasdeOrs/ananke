import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { RequestContextService } from './request-context.service';
import { RequestWithUser } from './request-with-user';

// Global, structured request logging — one JSON line per request, logged
// once the response has actually finished (so `statusCode` is always the
// real one, whether the route succeeded or ContractErrorFilter wrote an
// error response). Deliberately logs only metadata, never request/response
// bodies, to avoid leaking financial data or PII into logs. No service is
// touched to make this happen.
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  constructor(private readonly requestContext: RequestContextService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const req = httpContext.getRequest<RequestWithUser>();
    const res = httpContext.getResponse<Response>();
    const startedAt = Date.now();
    // Captured synchronously here (guaranteed to run inside the
    // AsyncLocalStorage context set up by RequestContextMiddleware) rather
    // than re-read inside the 'finish' callback below, to not depend on
    // whether Node's EventEmitter preserves ALS context across the event.
    const requestContext = this.requestContext.get();

    res.on('finish', () => {
      const entry = {
        requestId: requestContext?.requestId,
        correlationId: requestContext?.correlationId,
        userId: req.userId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
      };
      this.logger.log(JSON.stringify(entry));
    });

    return next.handle();
  }
}
