import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { WithRecommendations } from './with-recommendations';

// Wraps every controller result in the "Standard Success Response" envelope
// from docs/API-specification.md: { success, data, recommendations, warnings }.
// The /health route is intentionally excluded — the spec documents it returning
// a bare { status } body, matching common health-check conventions.
//
// A capability that has recommendations returns a WithRecommendations
// wrapper; this interceptor lifts `recommendations` to the top level of the
// envelope (sibling to `data`, not nested inside it). Everything else is
// treated as plain `data` with no recommendations, unchanged from before.
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();

    if (request.path.endsWith('/health')) {
      return next.handle();
    }

    return next.handle().pipe(
      map((value) => {
        if (value instanceof WithRecommendations) {
          return {
            success: true,
            data: value.data,
            recommendations: value.recommendations,
            warnings: [],
          };
        }

        return {
          success: true,
          data: value ?? null,
          recommendations: [],
          warnings: [],
        };
      }),
    );
  }
}
