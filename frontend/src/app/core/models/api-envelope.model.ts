import { Recommendation } from './recommendation.model';

// Mirrors the backend's Standard Success/Error Response
// (docs/API-specification.md) exactly — this is the wire shape, not a
// frontend-friendly shape. ApiService unwraps this into ApiResult<T> so the
// rest of the app never has to think about `success`/`data` nesting.
export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  recommendations: Recommendation[];
  warnings: string[];
}

export interface ApiErrorEnvelope {
  success: false;
  errors: ApiErrorItem[];
}

export interface ApiErrorItem {
  code: string;
  message: string;
  field?: string;
}

// What ApiService actually returns to callers — the envelope's `data`
// unwrapped, with `recommendations`/`warnings` alongside it rather than
// buried inside `data`, matching how the backend treats them as top-level
// siblings, not nested fields.
export interface ApiResult<T> {
  data: T;
  recommendations: Recommendation[];
  warnings: string[];
}
