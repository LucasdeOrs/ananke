import { randomUUID } from 'node:crypto';
import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { RequestContextService } from './request-context.service';

const CORRELATION_ID_HEADER = 'x-correlation-id';

// Seeds the AsyncLocalStorage context for the lifetime of the request —
// applied globally, before SingleUserMiddleware, so requestId/correlationId
// are available to every layer downstream (interceptors, filters) without
// threading them through function signatures.
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(private readonly requestContext: RequestContextService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const requestId = randomUUID();
    const correlationId = req.header(CORRELATION_ID_HEADER) || randomUUID();

    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Correlation-Id', correlationId);

    this.requestContext.run({ requestId, correlationId }, () => next());
  }
}
