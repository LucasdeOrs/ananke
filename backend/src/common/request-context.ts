import { AsyncLocalStorage } from 'node:async_hooks';

// requestId is always generated fresh per request; correlationId is accepted
// from an inbound X-Correlation-Id header when present, so a caller can tie
// several requests together, and generated otherwise.
export interface RequestContext {
  requestId: string;
  correlationId: string;
}

export const requestContextStorage = new AsyncLocalStorage<RequestContext>();
