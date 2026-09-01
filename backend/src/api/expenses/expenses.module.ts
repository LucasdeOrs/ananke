import { Module } from '@nestjs/common';
import { ExpenseManagementCapability } from '../../application/capabilities/expense-management.capability';
import { BudgetService } from '../../application/services/budget.service';
import { CategoryCorrectionService } from '../../application/services/category-correction.service';
import { ExpenseService } from '../../application/services/expense.service';
import { RecurringExpenseMaterializationService } from '../../application/services/recurring-expense-materialization.service';
import { ProjectionService } from '../../application/services/projection.service';
import { IdempotencyStore } from '../../common/idempotency.store';
import { PrismaBudgetRepository } from '../../infrastructure/persistence/prisma-budget.repository';
import { PrismaCategoryCorrectionRepository } from '../../infrastructure/persistence/prisma-category-correction.repository';
import { PrismaCategoryRepository } from '../../infrastructure/persistence/prisma-category.repository';
import { PrismaExpenseRepository } from '../../infrastructure/persistence/prisma-expense.repository';
import { PrismaFinancialProfileRepository } from '../../infrastructure/persistence/prisma-financial-profile.repository';
import { PrismaRecurringExpenseRepository } from '../../infrastructure/persistence/prisma-recurring-expense.repository';
import {
  BUDGET_REPOSITORY,
  CATEGORY_CORRECTION_REPOSITORY,
  CATEGORY_REPOSITORY,
  EXPENSE_REPOSITORY,
  FINANCIAL_PROFILE_REPOSITORY,
  RECURRING_EXPENSE_REPOSITORY,
} from '../../infrastructure/persistence/tokens';
import { ExpensesController } from './expenses.controller';

@Module({
  controllers: [ExpensesController],
  providers: [
    ExpenseManagementCapability,
    ExpenseService,
    BudgetService,
    ProjectionService,
    RecurringExpenseMaterializationService,
    CategoryCorrectionService,
    IdempotencyStore,
    { provide: EXPENSE_REPOSITORY, useClass: PrismaExpenseRepository },
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
    { provide: BUDGET_REPOSITORY, useClass: PrismaBudgetRepository },
    { provide: FINANCIAL_PROFILE_REPOSITORY, useClass: PrismaFinancialProfileRepository },
    { provide: RECURRING_EXPENSE_REPOSITORY, useClass: PrismaRecurringExpenseRepository },
    { provide: CATEGORY_CORRECTION_REPOSITORY, useClass: PrismaCategoryCorrectionRepository },
  ],
  exports: [ExpenseManagementCapability],
})
export class ExpensesModule {}
