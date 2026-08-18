import { Inject, Injectable } from '@nestjs/common';
import { BudgetRepository } from '../../domain/budget/budget.repository';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { FinancialProfileRepository } from '../../domain/financial-profile/financial-profile.repository';
import { calculateProjection, Projection } from '../../domain/planning/projection.calculator';
import { DomainException } from '../../domain/shared/domain-exception';
import {
  BUDGET_REPOSITORY,
  EXPENSE_REPOSITORY,
  FINANCIAL_PROFILE_REPOSITORY,
} from '../../infrastructure/persistence/tokens';
import { PlanningPeriod } from '../contracts/planning.contracts';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

export interface ProjectionSnapshot {
  period: PlanningPeriod;
  projection: Projection;
}

// Financial Core (Decision Engine) for Financial Planning. Composes the
// three existing repositories — no new persistence, nothing stored here.
@Injectable()
export class ProjectionService {
  constructor(
    @Inject(FINANCIAL_PROFILE_REPOSITORY) private readonly profiles: FinancialProfileRepository,
    @Inject(BUDGET_REPOSITORY) private readonly budgets: BudgetRepository,
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    private readonly materialization: RecurringExpenseMaterializationService,
  ) {}

  async project(userId: string, month?: number, year?: number): Promise<ProjectionSnapshot> {
    const period = resolvePeriod(month, year);
    await this.materialization.ensureMaterialized(userId, period.month, period.year);

    const profile = await this.getProfileOrThrow(userId);
    const budgetRows = await this.budgets.list(userId, { month: period.month, year: period.year });

    const consumedByCategory = await this.expenses.sumActiveAmountsByCategories(
      userId,
      budgetRows.map((budget) => budget.categoryId),
      period.month,
      period.year,
    );
    const categoryConsumptions = budgetRows.map((budget) => ({
      categoryId: budget.categoryId,
      limitAmount: budget.limitAmount.value,
      consumedAmount: consumedByCategory[budget.categoryId] ?? 0,
    }));

    const totalSpent = await this.expenses.sumActiveAmountForPeriod(userId, period.month, period.year);

    const projection = calculateProjection({
      monthlyIncome: profile.monthlyIncome,
      investmentTarget: profile.investmentGoal,
      totalSpent,
      categoryConsumptions,
    });

    return { period, projection };
  }

  private async getProfileOrThrow(userId: string) {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile) {
      throw new DomainException({
        code: 'FINANCIAL_PROFILE_NOT_FOUND',
        message: 'Financial profile not found for this user.',
      });
    }
    return profile;
  }
}

function resolvePeriod(month?: number, year?: number): PlanningPeriod {
  const now = new Date();
  return {
    month: month ?? now.getUTCMonth() + 1,
    year: year ?? now.getUTCFullYear(),
  };
}
