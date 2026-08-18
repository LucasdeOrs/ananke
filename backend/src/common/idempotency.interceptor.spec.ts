import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { IdempotencyStore } from './idempotency.store';

function buildContext(req: unknown): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext;
}

function buildRequest(userId: string, idempotencyKey: string | undefined): { userId: string; header: (name: string) => string | undefined } {
  return { userId, header: () => idempotencyKey };
}

describe('IdempotencyInterceptor', () => {
  it('passes through untouched when no Idempotency-Key header is present', (done) => {
    const interceptor = new IdempotencyInterceptor(new IdempotencyStore());
    const handler: CallHandler = { handle: () => of({ result: 1 }) };

    interceptor.intercept(buildContext(buildRequest('user-1', undefined)), handler).subscribe((value) => {
      expect(value).toEqual({ result: 1 });
      done();
    });
  });

  it('executes the handler on the first call and caches the result', (done) => {
    const interceptor = new IdempotencyInterceptor(new IdempotencyStore());
    let calls = 0;
    const handler: CallHandler = {
      handle: () => {
        calls++;
        return of({ result: calls });
      },
    };

    interceptor.intercept(buildContext(buildRequest('user-1', 'key-1')), handler).subscribe((value) => {
      expect(value).toEqual({ result: 1 });
      expect(calls).toBe(1);
      done();
    });
  });

  it('replays the cached result on a second call with the same key, without re-executing the handler', (done) => {
    const store = new IdempotencyStore();
    const interceptor = new IdempotencyInterceptor(store);
    let calls = 0;
    const handler: CallHandler = {
      handle: () => {
        calls++;
        return of({ result: calls });
      },
    };

    interceptor.intercept(buildContext(buildRequest('user-1', 'key-1')), handler).subscribe((first) => {
      expect(first).toEqual({ result: 1 });

      interceptor.intercept(buildContext(buildRequest('user-1', 'key-1')), handler).subscribe((second) => {
        expect(second).toEqual({ result: 1 });
        expect(calls).toBe(1);
        done();
      });
    });
  });

  it('executes again for a different Idempotency-Key', (done) => {
    const interceptor = new IdempotencyInterceptor(new IdempotencyStore());
    let calls = 0;
    const handler: CallHandler = {
      handle: () => {
        calls++;
        return of({ result: calls });
      },
    };

    interceptor.intercept(buildContext(buildRequest('user-1', 'key-1')), handler).subscribe((first) => {
      expect(first).toEqual({ result: 1 });

      interceptor.intercept(buildContext(buildRequest('user-1', 'key-2')), handler).subscribe((second) => {
        expect(second).toEqual({ result: 2 });
        expect(calls).toBe(2);
        done();
      });
    });
  });
});
