import { Inject, Injectable } from '@nestjs/common';
import { Budget } from '../../domain/budget/budget.entity';
import { BudgetListFilter, BudgetRepository } from '../../domain/budget/budget.repository';
import { BudgetConsumption, calculateBudgetConsumption } from '../../domain/budget/budget-consumption.calculator';
import { CategoryRepository } from '../../domain/category/category.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { BUDGET_REPOSITORY, CATEGORY_REPOSITORY, EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { CreateBudgetRequest, ListBudgetsFilter } from '../contracts/budget.contracts';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

// Financial Core (Decision Engine) for budgets. Consumption is always
// calculated on demand from Expenses — never stored, never trusted from
// elsewhere (docs/Domain-model.md, docs/Database-design.md).
@Injectable()
export class BudgetService {
  constructor(
    @Inject(BUDGET_REPOSITORY) private readonly budgets: BudgetRepository,
    @Inject(CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    private readonly materialization: RecurringExpenseMaterializationService,
  ) {}

  async create(userId: string, request: CreateBudgetRequest): Promise<Budget> {
    const { month, year } = resolvePeriod(request.planningMonth, request.planningYear);

    await this.assertCategoryExists(userId, request.categoryId);

    const existing = await this.budgets.findByCategoryAndPeriod(userId, request.categoryId, month, year);
    if (existing) {
      throw new DomainException({
        code: 'BUDGET_ALREADY_EXISTS',
        message: 'A budget already exists for this category and planning period.',
        field: 'categoryId',
      });
    }

    const budget = Budget.register({
      userId,
      categoryId: request.categoryId,
      planningMonth: month,
      planningYear: year,
      limitAmount: request.limitAmount,
    });

    return this.budgets.save(budget);
  }

  async updateLimit(userId: string, budgetId: string, limitAmount: number): Promise<Budget> {
    const budget = await this.getOrThrow(userId, budgetId);
    budget.updateLimit(limitAmount);
    return this.budgets.update(budget);
  }

  async list(userId: string, filter: ListBudgetsFilter): Promise<Budget[]> {
    const { month, year } = resolvePeriod(filter.month, filter.year);
    return this.budgets.list(userId, { month, year, categoryId: filter.categoryId } satisfies BudgetListFilter);
  }

  async calculateConsumption(userId: string, budget: Budget): Promise<BudgetConsumption> {
    await this.materialization.ensureMaterialized(userId, budget.planningMonth, budget.planningYear);

    const consumedAmount = await this.expenses.sumActiveAmount(userId, {
      categoryId: budget.categoryId,
      month: budget.planningMonth,
      year: budget.planningYear,
    });
    return calculateBudgetConsumption(budget.limitAmount.value, consumedAmount);
  }

  // Batched form of calculateConsumption for multiple budgets in the same
  // period — one grouped aggregate query instead of one per budget. Budgets
  // spanning different periods would mix up the aggregate window, so this
  // only supports a single (month, year) at a time; callers with mixed
  // periods must group by period before calling this.
  async calculateConsumptionBatch(userId: string, budgets: Budget[]): Promise<Map<string, BudgetConsumption>> {
    const result = new Map<string, BudgetConsumption>();
    if (budgets.length === 0) {
      return result;
    }

    const { planningMonth: month, planningYear: year } = budgets[0];
    await this.materialization.ensureMaterialized(userId, month, year);
    const consumedByCategory = await this.expenses.sumActiveAmountsByCategories(
      userId,
      budgets.map((budget) => budget.categoryId),
      month,
      year,
    );

    for (const budget of budgets) {
      const consumedAmount = consumedByCategory[budget.categoryId] ?? 0;
      result.set(budget.id, calculateBudgetConsumption(budget.limitAmount.value, consumedAmount));
    }

    return result;
  }

  private async assertCategoryExists(userId: string, categoryId: string): Promise<void> {
    const category = await this.categories.findById(categoryId, userId);
    if (!category) {
      throw new DomainException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'The specified category does not exist.',
        field: 'categoryId',
      });
    }
  }

  private async getOrThrow(userId: string, budgetId: string): Promise<Budget> {
    const budget = await this.budgets.findById(budgetId, userId);
    if (!budget) {
      throw new DomainException({ code: 'BUDGET_NOT_FOUND', message: 'Budget not found.', field: 'budgetId' });
    }
    return budget;
  }
}

function resolvePeriod(month?: number, year?: number): { month: number; year: number } {
  const now = new Date();
  return {
    month: month ?? now.getUTCMonth() + 1,
    year: year ?? now.getUTCFullYear(),
  };
}
