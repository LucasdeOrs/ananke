import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { ApiError, ApiErrorEnvelope, DEFAULT_FRIENDLY_MESSAGE, HTTP_STATUS_FRIENDLY_MESSAGES } from '../models';

// Central place that turns any failed HTTP call into a normalized ApiError
// — components/stores consume this instead of raw HttpErrorResponse
// objects. Only builds the error structure; it never shows it (no
// snackbar/toast/alert here) — that decision belongs to whichever
// feature/component actually needs to display it.
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(catchError((error: HttpErrorResponse) => throwError(() => toApiError(error))));
};

function toApiError(error: HttpErrorResponse): ApiError {
  const friendlyMessage = HTTP_STATUS_FRIENDLY_MESSAGES[error.status] ?? DEFAULT_FRIENDLY_MESSAGE;

  // The backend's standard error envelope (docs/API-specification.md):
  // {success:false, errors:[{code, message, field?}]}. Present whenever the
  // request actually reached the backend and it rejected it.
  const body = error.error as Partial<ApiErrorEnvelope> | null;
  const firstError = body && body.success === false ? body.errors?.[0] : undefined;

  if (firstError) {
    return {
      status: error.status,
      code: firstError.code,
      message: firstError.message,
      field: firstError.field,
      friendlyMessage,
    };
  }

  // No contract body to read — the request never reached the backend
  // (network failure, CORS, DNS, timeout before a response).
  return {
    status: error.status,
    code: 'NETWORK_ERROR',
    message: error.message,
    friendlyMessage,
  };
}
