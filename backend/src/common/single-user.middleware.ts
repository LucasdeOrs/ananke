import { Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NextFunction, Response } from 'express';
import { RequestWithUser } from './request-with-user';

// Phase 1 has no real authentication (approved decision — see docs/PRD.md §5).
// Every request is stamped with the single env-configured user so that
// controllers/capabilities are already written against a `userId`, matching
// what a future multi-user version would look like.
@Injectable()
export class SingleUserMiddleware implements NestMiddleware {
  constructor(private readonly config: ConfigService) {}

  use(req: RequestWithUser, _res: Response, next: NextFunction): void {
    req.userId = this.config.get<string>('SINGLE_USER_ID')!;
    next();
  }
}
