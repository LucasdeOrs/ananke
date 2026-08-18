import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResult, ApiSuccessEnvelope } from '../models';

export interface ApiRequestOptions {
  params?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
}

// Centralizes every HTTP call to the Ananke backend. Responsibilities end
// at transport: building the URL, sending the request, and unwrapping the
// {success, data, recommendations, warnings} envelope
// (docs/API-specification.md) into ApiResult<T>. It never contains business
// rules — feature services decide what to call and what to do with the
// result; error handling for non-2xx responses lives in
// core/interceptors/error.interceptor.ts, not here.
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  get<T>(path: string, options?: ApiRequestOptions): Observable<ApiResult<T>> {
    return this.http
      .get<ApiSuccessEnvelope<T>>(this.buildUrl(path), this.buildRequestOptions(options))
      .pipe(map((envelope) => this.unwrap(envelope)));
  }

  post<T>(path: string, body: unknown, options?: ApiRequestOptions): Observable<ApiResult<T>> {
    return this.http
      .post<ApiSuccessEnvelope<T>>(this.buildUrl(path), body, this.buildRequestOptions(options))
      .pipe(map((envelope) => this.unwrap(envelope)));
  }

  put<T>(path: string, body: unknown, options?: ApiRequestOptions): Observable<ApiResult<T>> {
    return this.http
      .put<ApiSuccessEnvelope<T>>(this.buildUrl(path), body, this.buildRequestOptions(options))
      .pipe(map((envelope) => this.unwrap(envelope)));
  }

  delete<T>(path: string, options?: ApiRequestOptions): Observable<ApiResult<T>> {
    return this.http
      .delete<ApiSuccessEnvelope<T>>(this.buildUrl(path), this.buildRequestOptions(options))
      .pipe(map((envelope) => this.unwrap(envelope)));
  }

  private unwrap<T>(envelope: ApiSuccessEnvelope<T>): ApiResult<T> {
    return {
      data: envelope.data,
      recommendations: envelope.recommendations,
      warnings: envelope.warnings,
    };
  }

  private buildUrl(path: string): string {
    return `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  }

  private buildRequestOptions(options?: ApiRequestOptions): { params?: HttpParams; headers?: Record<string, string> } {
    if (!options?.params) {
      return { headers: options?.headers };
    }
    let params = new HttpParams();
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined) {
        params = params.set(key, String(value));
      }
    }
    return { params, headers: options?.headers };
  }
}
