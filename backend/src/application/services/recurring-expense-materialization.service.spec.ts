import { Expense } from '../../domain/expense/expense.entity';
import {
  ExpenseAmountFilter,
  ExpenseListFilter,
  ExpenseListResult,
  ExpenseRepository,
} from '../../domain/expense/expense.repository';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

class InMemoryExpenseRepository implements ExpenseRepository {
  readonly items = new Map<string, Expense>();

  async save(expense: Expense): Promise<Expense> {
    this.items.set(expense.id, expense);
    return expense;
  }

  async update(expense: Expense): Promise<Expense> {
    this.items.set(expense.id, expense);
    return expense;
  }

  async findById(id: string, userId: string): Promise<Expense | null> {
    const expense = this.items.get(id);
    return expense && expense.userId === userId && !expense.isDeleted ? expense : null;
  }

  async list(userId: string, _filter: ExpenseListFilter): Promise<ExpenseListResult> {
    const items = [...this.items.values()].filter((e) => e.userId === userId && !e.isDeleted);
    return { items, total: items.length };
  }

  async sumActiveAmount(userId: string, filter: ExpenseAmountFilter): Promise<number> {
    return [...this.items.values()]
      .filter(
        (e) =>
          e.userId === userId &&
          !e.isDeleted &&
          e.categoryId === filter.categoryId &&
          e.occurredAt.getUTCMonth() + 1 === filter.month &&
          e.occurredAt.getUTCFullYear() === filter.year,
      )
      .reduce((sum, e) => sum + e.amount.value, 0);
  }

  async sumActiveAmountForPeriod(userId: string, month: number, year: number): Promise<number> {
    return [...this.items.values()]
      .filter((e) => e.userId === userId && !e.isDeleted && e.occurredAt.getUTCMonth() + 1 === month && e.occurredAt.getUTCFullYear() === year)
      .reduce((sum, e) => sum + e.amount.value, 0);
  }

  async sumActiveAmountsByCategories(
    userId: string,
    categoryIds: string[],
    month: number,
    year: number,
  ): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = await this.sumActiveAmount(userId, { categoryId, month, year });
    }
    return sums;
  }

  async findMaterializedRecurringExpenseIds(
    userId: string,
    recurringExpenseIds: string[],
    month: number,
    year: number,
  ): Promise<Set<string>> {
    const found = new Set<string>();
    for (const expense of this.items.values()) {
      if (
        expense.userId === userId &&
        expense.recurringExpenseId &&
        recurringExpenseIds.includes(expense.recurringExpenseId) &&
        expense.occurrenceDate &&
        expense.occurrenceDate.getUTCMonth() + 1 === month &&
        expense.occurrenceDate.getUTCFullYear() === year
      ) {
        found.add(expense.recurringExpenseId);
      }
    }
    return found;
  }

  async createManyMaterialized(expenses: Expense[]): Promise<void> {
    for (const expense of expenses) {
      this.items.set(expense.id, expense);
    }
  }

  async sumActiveAmountForDateRange(userId: string, start: Date, end: Date): Promise<number> {
    return [...this.items.values()]
      .filter(
        (e) =>
          e.userId === userId &&
          !e.isDeleted &&
          e.occurredAt.getTime() >= start.getTime() &&
          e.occurredAt.getTime() < end.getTime(),
      )
      .reduce((sum, e) => sum + e.amount.value, 0);
  }

  async sumActiveAmountsByCategoriesForDateRange(): Promise<Record<string, number>> {
    return {};
  }

  async countActiveByMerchantAndCategory(): Promise<Record<string, number>> {
    return {};
  }
}

class InMemoryRecurringExpenseRepository implements RecurringExpenseRepository {
  constructor(private readonly items: RecurringExpense[] = []) {}

  async findById(id: string, userId: string): Promise<RecurringExpense | null> {
    return this.items.find((item) => item.id === id && item.userId === userId) ?? null;
  }

  async listByUser(userId: string): Promise<RecurringExpense[]> {
    return this.items.filter((item) => item.userId === userId);
  }

  async save(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    this.items.push(recurringExpense);
    return recurringExpense;
  }

  async update(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    return recurringExpense;
  }

  async delete(): Promise<void> {}
}

const USER_ID = 'user-1';
const CATEGORY_ID = 'category-1';

function buildTemplate(overrides: Partial<{ startDate: Date; endDate?: Date; amount: number }> = {}): RecurringExpense {
  return RecurringExpense.register({
    userId: USER_ID,
    categoryId: CATEGORY_ID,
    description: 'Netflix',
    amount: overrides.amount ?? 4990,
    frequency: 'monthly',
    startDate: overrides.startDate ?? new Date('2026-01-01T00:00:00Z'),
    endDate: overrides.endDate,
  });
}

describe('RecurringExpenseMaterializationService', () => {
  it('does nothing when the user has no recurring expense templates', async () => {
    const expenseRepository = new InMemoryExpenseRepository();
    const service = new RecurringExpenseMaterializationService(
      new InMemoryRecurringExpenseRepository([]),
      expenseRepository,
    );

    await service.ensureMaterialized(USER_ID, 8, 2026);

    expect(expenseRepository.items.size).toBe(0);
  });

  it('materializes an eligible occurrence as a real Expense row', async () => {
    const expenseRepository = new InMemoryExpenseRepository();
    const template = buildTemplate();
    const service = new RecurringExpenseMaterializationService(
      new InMemoryRecurringExpenseRepository([template]),
      expenseRepository,
    );

    await service.ensureMaterialized(USER_ID, 8, 2026);

    const created = [...expenseRepository.items.values()];
    expect(created).toHaveLength(1);
    expect(created[0].source).toBe('recurring');
    expect(created[0].recurringExpenseId).toBe(template.id);
    expect(created[0].categoryId).toBe(CATEGORY_ID);
    expect(created[0].amount.value).toBe(4990);
    expect(created[0].occurrenceDate).toEqual(new Date(Date.UTC(2026, 7, 1)));
  });

  it('does not duplicate an occurrence already materialized (active)', async () => {
    const expenseRepository = new InMemoryExpenseRepository();
    const template = buildTemplate();
    const service = new RecurringExpenseMaterializationService(
      new InMemoryRecurringExpenseRepository([template]),
      expenseRepository,
    );

    await service.ensureMaterialized(USER_ID, 8, 2026);
    await service.ensureMaterialized(USER_ID, 8, 2026);

    expect(expenseRepository.items.size).toBe(1);
  });

  it('does not re-materialize an occurrence that was soft-deleted (no reappearance)', async () => {
    const expenseRepository = new InMemoryExpenseRepository();
    const template = buildTemplate();
    const service = new RecurringExpenseMaterializationService(
      new InMemoryRecurringExpenseRepository([template]),
      expenseRepository,
    );

    await service.ensureMaterialized(USER_ID, 8, 2026);
    const [created] = [...expenseRepository.items.values()];
    created.markDeleted();
    await expenseRepository.update(created);

    await service.ensureMaterialized(USER_ID, 8, 2026);

    expect(expenseRepository.items.size).toBe(1);
    expect([...expenseRepository.items.values()][0].isDeleted).toBe(true);
  });

  it('does not materialize a period before the template startDate', async () => {
    const expenseRepository = new InMemoryExpenseRepository();
    const template = buildTemplate({ startDate: new Date('2026-08-01T00:00:00Z') });
    const service = new RecurringExpenseMaterializationService(
      new InMemoryRecurringExpenseRepository([template]),
      expenseRepository,
    );

    await service.ensureMaterialized(USER_ID, 7, 2026);

    expect(expenseRepository.items.size).toBe(0);
  });

  it('does not materialize a period after the template endDate', async () => {
    const expenseRepository = new InMemoryExpenseRepository();
    const template = buildTemplate({
      startDate: new Date('2026-01-01T00:00:00Z'),
      endDate: new Date('2026-05-01T00:00:00Z'),
    });
    const service = new RecurringExpenseMaterializationService(
      new InMemoryRecurringExpenseRepository([template]),
      expenseRepository,
    );

    await service.ensureMaterialized(USER_ID, 6, 2026);

    expect(expenseRepository.items.size).toBe(0);
  });

  it('materializes multiple eligible templates in a single call', async () => {
    const expenseRepository = new InMemoryExpenseRepository();
    const templateA = buildTemplate();
    const templateB = buildTemplate({ amount: 1000 });
    const service = new RecurringExpenseMaterializationService(
      new InMemoryRecurringExpenseRepository([templateA, templateB]),
      expenseRepository,
    );

    await service.ensureMaterialized(USER_ID, 8, 2026);

    expect(expenseRepository.items.size).toBe(2);
  });
});
