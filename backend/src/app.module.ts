import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { BudgetsModule } from './api/budgets/budgets.module';
import { CategoriesModule } from './api/categories/categories.module';
import { ChatModule } from './api/chat/chat.module';
import { ExpensesModule } from './api/expenses/expenses.module';
import { GoalsModule } from './api/goals/goals.module';
import { HealthModule } from './api/health/health.module';
import { InsightsModule } from './api/insights/insights.module';
import { PlanningModule } from './api/planning/planning.module';
import { ProfileModule } from './api/profile/profile.module';
import { RecurringExpensesModule } from './api/recurring-expenses/recurring-expenses.module';
import { SimulationsModule } from './api/simulations/simulations.module';
import { LoggingInterceptor } from './common/logging.interceptor';
import { RequestContextMiddleware } from './common/request-context.middleware';
import { RequestContextService } from './common/request-context.service';
import { SingleUserMiddleware } from './common/single-user.middleware';
import { CHAT_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, TimeoutInterceptor } from './common/timeout.interceptor';
import { validateEnv } from './infrastructure/config/env.config';
import { PrismaModule } from './infrastructure/prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    PrismaModule,
    HealthModule,
    ExpensesModule,
    BudgetsModule,
    CategoriesModule,
    GoalsModule,
    ProfileModule,
    PlanningModule,
    SimulationsModule,
    RecurringExpensesModule,
    InsightsModule,
    ChatModule,
  ],
  providers: [
    RequestContextService,
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    {
      provide: APP_INTERCEPTOR,
      // Factory instead of useClass: TimeoutInterceptor takes plain-number
      // constructor args (the two timeout values), which aren't resolvable
      // as Nest DI tokens — a factory lets it stay a normal, directly
      // testable class (`new TimeoutInterceptor(20, 200)` in its spec)
      // without a custom injection token just for two constants.
      useFactory: () => new TimeoutInterceptor(DEFAULT_TIMEOUT_MS, CHAT_TIMEOUT_MS),
    },
  ],
  exports: [RequestContextService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // RequestContextMiddleware runs first so requestId/correlationId exist
    // for the rest of the request, including SingleUserMiddleware and every
    // downstream interceptor/filter.
    consumer.apply(RequestContextMiddleware, SingleUserMiddleware).forRoutes('*');
  }
}
