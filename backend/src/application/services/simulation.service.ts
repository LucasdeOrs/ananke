import { Inject, Injectable } from '@nestjs/common';
import { CategoryRepository } from '../../domain/category/category.repository';
import { ExpenseRepository } from '../../domain/expense/expense.repository';
import { ConfidenceLevel } from '../../domain/planning/projection.calculator';
import { Money } from '../../domain/shared/money.vo';
import { DomainException } from '../../domain/shared/domain-exception';
import { calculateSimulationImpact, Simulation } from '../../domain/simulation/simulation-impact.calculator';
import { CATEGORY_REPOSITORY, EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { BudgetService } from './budget.service';
import { ProjectionService } from './projection.service';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';
import { SimulationRequest } from '../contracts/simulation.contracts';

export interface SimulationSnapshot {
  simulation: Simulation;
  // The baseline projection's confidence — simulating a purchase doesn't
  // change income or budget count, so confidence is unaffected by it.
  confidence: ConfidenceLevel;
}

// Financial Core (Decision Engine) for Purchase Simulation. Composes
// ProjectionService and BudgetService (themselves Financial Core) plus
// ExpenseRepository/CategoryRepository — nothing here is persisted.
@Injectable()
export class SimulationService {
  constructor(
    private readonly projectionService: ProjectionService,
    private readonly budgetService: BudgetService,
    @Inject(CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    private readonly materialization: RecurringExpenseMaterializationService,
  ) {}

  async simulate(userId: string, request: SimulationRequest): Promise<SimulationSnapshot> {
    Money.create(request.amount);

    const { period, projection } = await this.projectionService.project(userId);
    // Redundant with ProjectionService's own call for this same period
    // (SimulationRequest has no period override — always current period),
    // but kept explicit per the approved Phase 3.4 touch-point decision:
    // buildCategoryImpact() reads ExpenseRepository directly below, so this
    // must not depend on ProjectionService's internal implementation detail.
    await this.materialization.ensureMaterialized(userId, period.month, period.year);

    const categoryImpact = request.categoryId
      ? await this.buildCategoryImpact(userId, request.categoryId, period.month, period.year)
      : undefined;

    const simulation = calculateSimulationImpact({
      amount: request.amount,
      monthlyIncome: projection.monthlyIncome,
      investmentTarget: projection.investmentTarget,
      totalSpentBefore: projection.totalSpent,
      categoryImpact,
    });

    return { simulation, confidence: projection.confidence };
  }

  private async buildCategoryImpact(userId: string, categoryId: string, month: number, year: number) {
    const category = await this.categories.findById(categoryId, userId);
    if (!category) {
      throw new DomainException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'The specified category does not exist.',
        field: 'categoryId',
      });
    }

    const consumedBefore = await this.expenses.sumActiveAmount(userId, { categoryId, month, year });
    const budgets = await this.budgetService.list(userId, { month, year, categoryId });
    const budget = budgets[0];

    if (!budget) {
      return undefined;
    }

    return { categoryId, limitAmount: budget.limitAmount.value, consumedBefore };
  }
}
