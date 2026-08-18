import { Module } from '@nestjs/common';
import { FinancialPlanningCapability } from '../../application/capabilities/financial-planning.capability';
import { ProjectionService } from '../../application/services/projection.service';
import { RecommendationService } from '../../application/services/recommendation.service';
import { RecurringExpenseMaterializationService } from '../../application/services/recurring-expense-materialization.service';
import { PrismaBudgetRepository } from '../../infrastructure/persistence/prisma-budget.repository';
import { PrismaExpenseRepository } from '../../infrastructure/persistence/prisma-expense.repository';
import { PrismaFinancialProfileRepository } from '../../infrastructure/persistence/prisma-financial-profile.repository';
import { PrismaRecurringExpenseRepository } from '../../infrastructure/persistence/prisma-recurring-expense.repository';
import {
  BUDGET_REPOSITORY,
  EXPENSE_REPOSITORY,
  FINANCIAL_PROFILE_REPOSITORY,
  RECURRING_EXPENSE_REPOSITORY,
} from '../../infrastructure/persistence/tokens';
import { PlanningController } from './planning.controller';

@Module({
  controllers: [PlanningController],
  providers: [
    FinancialPlanningCapability,
    ProjectionService,
    RecommendationService,
    RecurringExpenseMaterializationService,
    { provide: FINANCIAL_PROFILE_REPOSITORY, useClass: PrismaFinancialProfileRepository },
    { provide: BUDGET_REPOSITORY, useClass: PrismaBudgetRepository },
    { provide: EXPENSE_REPOSITORY, useClass: PrismaExpenseRepository },
    { provide: RECURRING_EXPENSE_REPOSITORY, useClass: PrismaRecurringExpenseRepository },
  ],
  exports: [FinancialPlanningCapability],
})
export class PlanningModule {}
