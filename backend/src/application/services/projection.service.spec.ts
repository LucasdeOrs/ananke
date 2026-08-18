import { Budget } from '../../domain/budget/budget.entity';
import { BudgetListFilter, BudgetRepository } from '../../domain/budget/budget.repository';
import { ExpenseAmountFilter, ExpenseRepository } from '../../domain/expense/expense.repository';
import { FinancialProfile } from '../../domain/financial-profile/financial-profile.entity';
import { FinancialProfileRepository } from '../../domain/financial-profile/financial-profile.repository';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { ProjectionService } from './projection.service';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

class StubRecurringExpenseRepository implements RecurringExpenseRepository {
  async findById(): Promise<RecurringExpense | null> {
    return null;
  }
  async listByUser(): Promise<RecurringExpense[]> {
    return [];
  }
  async save(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    return recurringExpense;
  }
  async update(recurringExpense: RecurringExpense): Promise<RecurringExpense> {
    return recurringExpense;
  }
  async delete(): Promise<void> {}
}

// Templates always resolve to an empty list, so ensureMaterialized() returns
// before ever touching its ExpenseRepository — safe to share a stub here.
function buildMaterialization(): RecurringExpenseMaterializationService {
  return new RecurringExpenseMaterializationService(
    new StubRecurringExpenseRepository(),
    {} as unknown as ExpenseRepository,
  );
}

const USER_ID = 'user-1';
const CATEGORY_ID = 'category-1';

function buildProfile(monthlyIncome: number, investmentGoal: number): FinancialProfile {
  const now = new Date('2026-08-01T00:00:00Z');
  return FinancialProfile.fromPersistence({
    id: 'profile-1',
    userId: USER_ID,
    monthlyIncome,
    investmentGoal,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    createdAt: now,
    updatedAt: now,
  });
}

class StubProfileRepository implements FinancialProfileRepository {
  constructor(private readonly profile: FinancialProfile | null) {}

  async findByUserId(userId: string): Promise<FinancialProfile | null> {
    return this.profile && this.profile.userId === userId ? this.profile : null;
  }

  async update(profile: FinancialProfile): Promise<FinancialProfile> {
    return profile;
  }
}

class StubBudgetRepository implements Pick<BudgetRepository, 'list'> {
  constructor(private readonly budgets: Budget[]) {}

  async list(userId: string, _filter: BudgetListFilter): Promise<Budget[]> {
    return this.budgets.filter((b) => b.userId === userId);
  }
}

class StubExpenseRepository
  implements Pick<ExpenseRepository, 'sumActiveAmount' | 'sumActiveAmountForPeriod' | 'sumActiveAmountsByCategories'>
{
  constructor(
    private readonly perCategoryAmount: number,
    private readonly totalAmount: number,
    private readonly amountsByCategory: Record<string, number> = {},
  ) {}

  async sumActiveAmount(_userId: string, _filter: ExpenseAmountFilter): Promise<number> {
    return this.perCategoryAmount;
  }

  async sumActiveAmountForPeriod(_userId: string, _month: number, _year: number): Promise<number> {
    return this.totalAmount;
  }

  async sumActiveAmountsByCategories(
    _userId: string,
    categoryIds: string[],
    _month: number,
    _year: number,
  ): Promise<Record<string, number>> {
    const sums: Record<string, number> = {};
    for (const categoryId of categoryIds) {
      sums[categoryId] = this.amountsByCategory[categoryId] ?? this.perCategoryAmount;
    }
    return sums;
  }
}

function buildBudget(): Budget {
  return Budget.register({
    userId: USER_ID,
    categoryId: CATEGORY_ID,
    planningMonth: 8,
    planningYear: 2026,
    limitAmount: 45000,
  });
}

describe('ProjectionService', () => {
  it('throws FINANCIAL_PROFILE_NOT_FOUND when the user has no profile', async () => {
    const service = new ProjectionService(
      new StubProfileRepository(null),
      new StubBudgetRepository([]) as unknown as BudgetRepository,
      new StubExpenseRepository(0, 0) as unknown as ExpenseRepository,
      buildMaterialization(),
    );

    await expect(service.project(USER_ID)).rejects.toMatchObject({
      error: { code: 'FINANCIAL_PROFILE_NOT_FOUND' },
    });
  });

  it('defaults to the current month/year when not provided', async () => {
    const now = new Date();
    const service = new ProjectionService(
      new StubProfileRepository(buildProfile(500000, 100000)),
      new StubBudgetRepository([]) as unknown as BudgetRepository,
      new StubExpenseRepository(0, 0) as unknown as ExpenseRepository,
      buildMaterialization(),
    );

    const { period } = await service.project(USER_ID);

    expect(period.month).toBe(now.getUTCMonth() + 1);
    expect(period.year).toBe(now.getUTCFullYear());
  });

  it('composes the profile, budgets and expenses into a full projection', async () => {
    const service = new ProjectionService(
      new StubProfileRepository(buildProfile(500000, 100000)),
      new StubBudgetRepository([buildBudget()]) as unknown as BudgetRepository,
      new StubExpenseRepository(30000, 120000) as unknown as ExpenseRepository,
      buildMaterialization(),
    );

    const { projection } = await service.project(USER_ID, 8, 2026);

    expect(projection.monthlyIncome).toBe(500000);
    expect(projection.investmentTarget).toBe(100000);
    expect(projection.totalSpent).toBe(120000);
    expect(projection.remainingBalance).toBe(380000);
    expect(projection.projectedInvestment).toBe(380000);
    expect(projection.safeSpendingLimit).toBe(280000);
    expect(projection.confidence).toBe('high');
    expect(projection.categories).toEqual([
      expect.objectContaining({ categoryId: CATEGORY_ID, limitAmount: 45000, consumedAmount: 30000 }),
    ]);
  });

  it('computes consumption per category using a single batched aggregate (multiple categories)', async () => {
    const otherCategoryId = 'category-2';
    const budgets = [
      buildBudget(),
      Budget.register({ userId: USER_ID, categoryId: otherCategoryId, planningMonth: 8, planningYear: 2026, limitAmount: 20000 }),
    ];
    const service = new ProjectionService(
      new StubProfileRepository(buildProfile(500000, 100000)),
      new StubBudgetRepository(budgets) as unknown as BudgetRepository,
      new StubExpenseRepository(0, 150000, { [CATEGORY_ID]: 30000, [otherCategoryId]: 5000 }) as unknown as ExpenseRepository,
      buildMaterialization(),
    );

    const { projection } = await service.project(USER_ID, 8, 2026);

    expect(projection.categories).toEqual([
      expect.objectContaining({ categoryId: CATEGORY_ID, consumedAmount: 30000 }),
      expect.objectContaining({ categoryId: otherCategoryId, consumedAmount: 5000 }),
    ]);
  });

  it('treats a budgeted category with no matching expenses as zero consumption', async () => {
    const service = new ProjectionService(
      new StubProfileRepository(buildProfile(500000, 100000)),
      new StubBudgetRepository([buildBudget()]) as unknown as BudgetRepository,
      new StubExpenseRepository(0, 0, {}) as unknown as ExpenseRepository,
      buildMaterialization(),
    );

    const { projection } = await service.project(USER_ID, 8, 2026);

    expect(projection.categories).toEqual([expect.objectContaining({ categoryId: CATEGORY_ID, consumedAmount: 0 })]);
  });

  it('counts spending from a category with no budget in the total but not in the per-category breakdown', async () => {
    // totalAmount (150000) includes an unbudgeted category's spending;
    // categories[] is built strictly from existing budgets, so that
    // category never appears in the per-category breakdown.
    const service = new ProjectionService(
      new StubProfileRepository(buildProfile(500000, 100000)),
      new StubBudgetRepository([buildBudget()]) as unknown as BudgetRepository,
      new StubExpenseRepository(0, 150000, { [CATEGORY_ID]: 30000 }) as unknown as ExpenseRepository,
      buildMaterialization(),
    );

    const { projection } = await service.project(USER_ID, 8, 2026);

    expect(projection.totalSpent).toBe(150000);
    expect(projection.categories).toHaveLength(1);
    expect(projection.categories[0].categoryId).toBe(CATEGORY_ID);
  });

  it('reports low confidence when income is not configured', async () => {
    const service = new ProjectionService(
      new StubProfileRepository(buildProfile(0, 0)),
      new StubBudgetRepository([]) as unknown as BudgetRepository,
      new StubExpenseRepository(0, 0) as unknown as ExpenseRepository,
      buildMaterialization(),
    );

    const { projection } = await service.project(USER_ID, 8, 2026);

    expect(projection.confidence).toBe('low');
  });
});
