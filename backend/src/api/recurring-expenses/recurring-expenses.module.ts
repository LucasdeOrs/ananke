import { Module } from '@nestjs/common';
import { RecurringExpenseManagementCapability } from '../../application/capabilities/recurring-expense-management.capability';
import { RecurringExpenseService } from '../../application/services/recurring-expense.service';
import { PrismaCategoryRepository } from '../../infrastructure/persistence/prisma-category.repository';
import { PrismaRecurringExpenseRepository } from '../../infrastructure/persistence/prisma-recurring-expense.repository';
import { CATEGORY_REPOSITORY, RECURRING_EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { RecurringExpensesController } from './recurring-expenses.controller';

@Module({
  controllers: [RecurringExpensesController],
  providers: [
    RecurringExpenseManagementCapability,
    RecurringExpenseService,
    { provide: RECURRING_EXPENSE_REPOSITORY, useClass: PrismaRecurringExpenseRepository },
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
  ],
  exports: [RecurringExpenseManagementCapability],
})
export class RecurringExpensesModule {}
