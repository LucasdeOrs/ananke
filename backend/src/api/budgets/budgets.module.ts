import { Module } from '@nestjs/common';
import { BudgetManagementCapability } from '../../application/capabilities/budget-management.capability';
import { BudgetService } from '../../application/services/budget.service';
import { RecommendationService } from '../../application/services/recommendation.service';
import { RecurringExpenseMaterializationService } from '../../application/services/recurring-expense-materialization.service';
import { PrismaBudgetRepository } from '../../infrastructure/persistence/prisma-budget.repository';
import { PrismaCategoryRepository } from '../../infrastructure/persistence/prisma-category.repository';
import { PrismaExpenseRepository } from '../../infrastructure/persistence/prisma-expense.repository';
import { PrismaRecurringExpenseRepository } from '../../infrastructure/persistence/prisma-recurring-expense.repository';
import {
  BUDGET_REPOSITORY,
  CATEGORY_REPOSITORY,
  EXPENSE_REPOSITORY,
  RECURRING_EXPENSE_REPOSITORY,
} from '../../infrastructure/persistence/tokens';
import { BudgetsController } from './budgets.controller';

@Module({
  controllers: [BudgetsController],
  providers: [
    BudgetManagementCapability,
    BudgetService,
    RecommendationService,
    RecurringExpenseMaterializationService,
    { provide: BUDGET_REPOSITORY, useClass: PrismaBudgetRepository },
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
    { provide: EXPENSE_REPOSITORY, useClass: PrismaExpenseRepository },
    { provide: RECURRING_EXPENSE_REPOSITORY, useClass: PrismaRecurringExpenseRepository },
  ],
  exports: [BudgetManagementCapability],
})
export class BudgetsModule {}
