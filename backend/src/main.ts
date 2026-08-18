import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ContractErrorFilter } from './common/contract-error.filter';
import { ResponseInterceptor } from './common/response.interceptor';

const DEFAULT_FRONTEND_URL = 'http://localhost:4200';
const JSON_BODY_LIMIT = '1mb';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  // Express-level concerns (helmet, body limit) can only be applied here,
  // on the bootstrapped app instance — unlike middleware/interceptors
  // registered through the module system, they don't reach the e2e test
  // suites (which build their own INestApplication per file, without
  // calling this function). Verified manually against the running server,
  // same treatment already given to CORS in an earlier phase.
  app.use(helmet());
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new ContractErrorFilter());

  // Single explicit origin from env — never a wildcard. Falls back to the
  // Angular dev server so local development keeps working without requiring
  // FRONTEND_URL to be set; production deployments must set it explicitly.
  app.enableCors({ origin: config.get<string>('FRONTEND_URL') ?? DEFAULT_FRONTEND_URL });

  const port = config.get<string>('PORT') ?? '3000';
  await app.listen(port);
}

bootstrap();
