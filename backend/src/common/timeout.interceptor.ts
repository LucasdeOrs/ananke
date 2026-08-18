import { CallHandler, ExecutionContext, Injectable, NestInterceptor, RequestTimeoutException } from '@nestjs/common';
import { Request } from 'express';
import { Observable, TimeoutError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';

export const DEFAULT_TIMEOUT_MS = 15_000;
export const CHAT_TIMEOUT_MS = 100_000;
const CHAT_PATH = '/api/v1/chat';

// Global HTTP timeout, protecting against a genuinely hung request (e.g. a
// stuck DB connection). POST /chat gets a much longer allowance since it
// depends on the Anthropic API and can legitimately take up to
// MAX_TOOL_ITERATIONS x ANTHROPIC_TIMEOUT_MS in the worst case — excluded by
// path, same pattern ResponseInterceptor already uses to exclude /health.
//
// Caveat (documented in docs/observability.md): rxjs's timeout() only stops
// listening to the underlying operation, it does not cancel it. A timed-out
// write (e.g. POST /expenses) may still complete in the background after
// the client already received a timeout error. Accepted as a known
// limitation for this phase — real cancellation would require plumbing an
// AbortController through Prisma/the Anthropic SDK.
@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  constructor(
    private readonly defaultTimeoutMs: number = DEFAULT_TIMEOUT_MS,
    private readonly chatTimeoutMs: number = CHAT_TIMEOUT_MS,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const timeoutMs = req.path === CHAT_PATH ? this.chatTimeoutMs : this.defaultTimeoutMs;

    return next.handle().pipe(
      timeout(timeoutMs),
      catchError((error: unknown) => {
        if (error instanceof TimeoutError) {
          throw new RequestTimeoutException('The request took too long to complete.');
        }
        throw error;
      }),
    );
  }
}
