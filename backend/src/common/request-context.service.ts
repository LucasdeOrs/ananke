import { Injectable } from '@nestjs/common';
import { RequestContext, requestContextStorage } from './request-context';

// Thin wrapper over the AsyncLocalStorage instance — kept as an injectable
// service (rather than importing the storage directly everywhere) so
// consumers (LoggingInterceptor, ContractErrorFilter) depend on a stable,
// mockable interface instead of a module-level singleton.
@Injectable()
export class RequestContextService {
  run<T>(context: RequestContext, callback: () => T): T {
    return requestContextStorage.run(context, callback);
  }

  get(): RequestContext | undefined {
    return requestContextStorage.getStore();
  }
}
