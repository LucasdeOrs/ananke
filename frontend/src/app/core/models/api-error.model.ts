// Normalized error shape produced by the error interceptor
// (core/interceptors/error.interceptor.ts) from any failed HTTP call —
// whether the backend responded with its standard error envelope or the
// request failed before reaching it (network error, CORS, etc.). Components
// consume this instead of raw HttpErrorResponse objects.
export interface ApiError {
  status: number;
  code: string;
  message: string;
  field?: string;
  friendlyMessage: string;
}

// One default, user-presentable message per status code this app knows how
// to distinguish (docs/observability.md HTTP Status Codes). Deliberately
// generic/non-technical — a specific component may still choose to show the
// backend's own `message` instead, this is just a sane fallback.
export const HTTP_STATUS_FRIENDLY_MESSAGES: Record<number, string> = {
  400: 'Please check the information provided and try again.',
  401: 'You need to sign in to do that.',
  403: "You don't have permission to do that.",
  404: "We couldn't find what you were looking for.",
  408: 'That took too long to respond. Please try again.',
  409: 'This conflicts with something that already exists.',
  413: "That's too large to send.",
  422: 'This request could not be processed.',
  429: "You're doing that too quickly — please wait a moment and try again.",
  500: 'Something went wrong on our end. Please try again shortly.',
  503: 'This feature is temporarily unavailable. Please try again shortly.',
};

export const DEFAULT_FRIENDLY_MESSAGE = 'Something unexpected happened. Please try again.';
