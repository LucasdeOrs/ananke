import { Injectable, signal } from '@angular/core';

// Holds the most recent X-Request-Id/X-Correlation-Id the backend returned
// (backend/src/common/request-context.middleware.ts,
// docs/observability.md). The frontend never generates these itself — this
// service only observes what request-context.interceptor.ts reads off
// response headers, useful later for support/bug-report tooling ("include
// this request ID when reporting an issue").
@Injectable({ providedIn: 'root' })
export class RequestContextService {
  private readonly _lastRequestId = signal<string | null>(null);
  private readonly _lastCorrelationId = signal<string | null>(null);

  readonly lastRequestId = this._lastRequestId.asReadonly();
  readonly lastCorrelationId = this._lastCorrelationId.asReadonly();

  update(requestId: string | null, correlationId: string | null): void {
    if (requestId) {
      this._lastRequestId.set(requestId);
    }
    if (correlationId) {
      this._lastCorrelationId.set(correlationId);
    }
  }
}
