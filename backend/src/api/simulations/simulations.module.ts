import { Module } from '@nestjs/common';
import { PurchaseSimulationCapability } from '../../application/capabilities/purchase-simulation.capability';
import { BudgetService } from '../../application/services/budget.service';
import { ProjectionService } from '../../application/services/projection.service';
import { RecommendationService } from '../../application/services/recommendation.service';
import { RecurringExpenseMaterializationService } from '../../application/services/recurring-expense-materialization.service';
import { SimulationService } from '../../application/services/simulation.service';
import { IdempotencyStore } from '../../common/idempotency.store';
import { PrismaBudgetRepository } from '../../infrastructure/persistence/prisma-budget.repository';
import { PrismaCategoryRepository } from '../../infrastructure/persistence/prisma-category.repository';
import { PrismaExpenseRepository } from '../../infrastructure/persistence/prisma-expense.repository';
import { PrismaFinancialProfileRepository } from '../../infrastructure/persistence/prisma-financial-profile.repository';
import { PrismaRecurringExpenseRepository } from '../../infrastructure/persistence/prisma-recurring-expense.repository';
import {
  BUDGET_REPOSITORY,
  CATEGORY_REPOSITORY,
  EXPENSE_REPOSITORY,
  FINANCIAL_PROFILE_REPOSITORY,
  RECURRING_EXPENSE_REPOSITORY,
} from '../../infrastructure/persistence/tokens';
import { SimulationsController } from './simulations.controller';

@Module({
  controllers: [SimulationsController],
  providers: [
    PurchaseSimulationCapability,
    SimulationService,
    ProjectionService,
    BudgetService,
    RecommendationService,
    RecurringExpenseMaterializationService,
    IdempotencyStore,
    { provide: FINANCIAL_PROFILE_REPOSITORY, useClass: PrismaFinancialProfileRepository },
    { provide: BUDGET_REPOSITORY, useClass: PrismaBudgetRepository },
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
    { provide: EXPENSE_REPOSITORY, useClass: PrismaExpenseRepository },
    { provide: RECURRING_EXPENSE_REPOSITORY, useClass: PrismaRecurringExpenseRepository },
  ],
  exports: [PurchaseSimulationCapability],
})
export class SimulationsModule {}
