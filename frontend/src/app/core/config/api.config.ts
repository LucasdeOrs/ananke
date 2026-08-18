import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

// Injection token instead of importing `environment` directly in
// ApiService — gives tests a clean override point
// (TestBed.overrideProvider(API_BASE_URL, ...)) and keeps the base URL out
// of business/service code, per "não hardcodar URLs nos services".
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});
