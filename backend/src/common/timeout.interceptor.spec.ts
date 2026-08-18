import { CallHandler, ExecutionContext, RequestTimeoutException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import { TimeoutInterceptor } from './timeout.interceptor';

function buildContext(path: string): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => ({ path }) }) } as unknown as ExecutionContext;
}

describe('TimeoutInterceptor', () => {
  it('passes through a response that resolves before the timeout', (done) => {
    const interceptor = new TimeoutInterceptor(50, 200);
    const handler: CallHandler = { handle: () => of({ ok: true }) };

    interceptor.intercept(buildContext('/api/v1/budgets'), handler).subscribe((value) => {
      expect(value).toEqual({ ok: true });
      done();
    });
  });

  it('throws RequestTimeoutException when the default timeout is exceeded', (done) => {
    const interceptor = new TimeoutInterceptor(20, 200);
    const handler: CallHandler = { handle: () => of({ ok: true }).pipe(delay(100)) };

    interceptor.intercept(buildContext('/api/v1/budgets'), handler).subscribe({
      next: () => done(new Error('expected a timeout error, got a value instead')),
      error: (error) => {
        expect(error).toBeInstanceOf(RequestTimeoutException);
        done();
      },
    });
  });

  it('gives /api/v1/chat the longer chat timeout instead of the default', (done) => {
    const interceptor = new TimeoutInterceptor(20, 200);
    // Exceeds the default (20ms) but not the chat timeout (200ms).
    const handler: CallHandler = { handle: () => of({ ok: true }).pipe(delay(60)) };

    interceptor.intercept(buildContext('/api/v1/chat'), handler).subscribe({
      next: (value) => {
        expect(value).toEqual({ ok: true });
        done();
      },
      error: done,
    });
  });

  it('rethrows non-timeout errors unchanged', (done) => {
    const interceptor = new TimeoutInterceptor(50, 200);
    const originalError = new Error('boom');
    const handler: CallHandler = { handle: () => throwError(() => originalError) };

    interceptor.intercept(buildContext('/api/v1/budgets'), handler).subscribe({
      next: () => done(new Error('expected an error, got a value instead')),
      error: (error) => {
        expect(error).toBe(originalError);
        done();
      },
    });
  });
});
