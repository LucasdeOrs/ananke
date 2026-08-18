import { Inject, Injectable } from '@nestjs/common';
import { Expense } from '../../domain/expense/expense.entity';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { resolveOccurrence } from '../../domain/recurring-expense/occurrence.calculator';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { EXPENSE_REPOSITORY, RECURRING_EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';

// Lazy/on-demand materialization (approved Phase 3.4 decision — no
// scheduler, no background job). Called as the first step of every read
// path that aggregates Expense data for a period (ExpenseService.list,
// BudgetService.calculateConsumption[Batch], ProjectionService.project,
// SimulationService.simulate), so a materialized occurrence is always
// visible by the time any of those paths reads the expenses table for
// that period.
@Injectable()
export class RecurringExpenseMaterializationService {
  constructor(
    @Inject(RECURRING_EXPENSE_REPOSITORY) private readonly recurringExpenses: RecurringExpenseRepository,
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
  ) {}

  async ensureMaterialized(userId: string, month: number, year: number): Promise<void> {
    const templates = await this.recurringExpenses.listByUser(userId);
    if (templates.length === 0) {
      return;
    }

    const today = new Date();
    const eligible = templates
      .map((template) => ({ template, occurrence: resolveOccurrence(template.startDate, template.endDate, month, year, today) }))
      .filter((entry): entry is { template: RecurringExpense; occurrence: { eligible: true; occurrenceDate: Date } } =>
        entry.occurrence.eligible === true,
      );
    if (eligible.length === 0) {
      return;
    }

    const alreadyMaterialized = await this.expenses.findMaterializedRecurringExpenseIds(
      userId,
      eligible.map((entry) => entry.template.id),
      month,
      year,
    );

    const missing = eligible.filter((entry) => !alreadyMaterialized.has(entry.template.id));
    if (missing.length === 0) {
      return;
    }

    const newExpenses = missing.map(({ template, occurrence }) =>
      Expense.register({
        userId,
        categoryId: template.categoryId,
        description: template.description,
        amount: template.amount.value,
        occurredAt: occurrence.occurrenceDate,
        merchant: template.merchant,
        source: 'recurring',
        recurringExpenseId: template.id,
        occurrenceDate: occurrence.occurrenceDate,
      }),
    );

    await this.expenses.createManyMaterialized(newExpenses);
  }
}
