import { HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { RequestContextService } from '../services/request-context.service';

// The backend generates and returns X-Request-Id/X-Correlation-Id on every
// response (backend/src/common/request-context.middleware.ts) — this
// interceptor only observes them, it never generates or injects request
// IDs itself. Default HTTP behavior (headers, correlation) is otherwise
// left untouched.
export const requestContextInterceptor: HttpInterceptorFn = (req, next) => {
  const requestContext = inject(RequestContextService);

  return next(req).pipe(
    tap((event: HttpEvent<unknown>) => {
      if (event instanceof HttpResponse) {
        requestContext.update(event.headers.get('X-Request-Id'), event.headers.get('X-Correlation-Id'));
      }
    }),
  );
};
