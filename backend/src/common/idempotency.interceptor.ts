import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, of, tap } from 'rxjs';
import { IdempotencyStore } from './idempotency.store';
import { RequestWithUser } from './request-with-user';

const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';

// Opt-in per request: only applies when the client sends an Idempotency-Key
// header. No key means normal behavior — this never blocks a request that
// isn't asking for dedup. Applied locally (@UseInterceptors) on the two
// mutation endpoints that need it, not globally — same pattern as the chat
// rate limiter (@UseGuards(ThrottlerGuard) applied only on ChatController).
// Caches the raw capability result (before the global ResponseInterceptor
// wraps it), so a replayed value still flows through the normal envelope
// wrapping on its way back to the client.
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly store: IdempotencyStore) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const key = req.header(IDEMPOTENCY_KEY_HEADER);

    if (!key) {
      return next.handle();
    }

    const cached = this.store.get(req.userId, key);
    if (cached !== undefined) {
      return of(cached);
    }

    return next.handle().pipe(tap((value) => this.store.set(req.userId, key, value)));
  }
}
