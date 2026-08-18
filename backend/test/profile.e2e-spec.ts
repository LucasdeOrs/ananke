import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ContractErrorFilter } from '../src/common/contract-error.filter';
import { ResponseInterceptor } from '../src/common/response.interceptor';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

// Basic integration coverage for Financial Profile / User Configuration
// (GET, PUT), running against the real dev Postgres with the profile
// provisioned by prisma/seed.ts. The original values are restored afterwards
// so this suite doesn't leave the dev profile mutated.
describe('Profile (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const userId = process.env.SINGLE_USER_ID ?? '00000000-0000-4000-8000-000000000001';
  let originalProfile: { monthlyIncome: number; investmentGoal: number; currency: string; timezone: string };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new ContractErrorFilter());
    await app.init();

    prisma = app.get(PrismaService);
    const profile = await prisma.financialProfile.findUniqueOrThrow({ where: { userId } });
    originalProfile = {
      monthlyIncome: profile.monthlyIncome,
      investmentGoal: profile.investmentGoal,
      currency: profile.currency,
      timezone: profile.timezone,
    };
  });

  afterAll(async () => {
    await prisma.financialProfile.update({ where: { userId }, data: originalProfile });
    await app.close();
  });

  it('reads the seeded financial profile', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/profile').expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      monthlyIncome: expect.any(Number),
      investmentGoal: expect.any(Number),
      currency: expect.any(String),
      timezone: expect.any(String),
    });
  });

  it('updates all profile fields', async () => {
    const response = await request(app.getHttpServer())
      .put('/api/v1/profile')
      .send({ monthlyIncome: 800000, investmentGoal: 200000, currency: 'BRL', timezone: 'America/Sao_Paulo' })
      .expect(200);

    expect(response.body.data).toMatchObject({
      monthlyIncome: 800000,
      investmentGoal: 200000,
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    });
  });

  it('updates a single field and preserves the others (partial update)', async () => {
    const response = await request(app.getHttpServer())
      .put('/api/v1/profile')
      .send({ investmentGoal: 250000 })
      .expect(200);

    expect(response.body.data).toMatchObject({
      monthlyIncome: 800000,
      investmentGoal: 250000,
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
    });
  });

  it('rejects a negative monthlyIncome with a validation error', async () => {
    const response = await request(app.getHttpServer())
      .put('/api/v1/profile')
      .send({ monthlyIncome: -100 })
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
  });

  it('reflects updates back on a subsequent GET', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/profile').expect(200);

    expect(response.body.data.investmentGoal).toBe(250000);
  });
});
