import { Injectable } from '@nestjs/common';
import { WithRecommendations } from '../../common/with-recommendations';
import { BudgetService } from '../services/budget.service';
import { RecommendationService } from '../services/recommendation.service';
import {
  BudgetResult,
  BudgetView,
  CreateBudgetRequest,
  ListBudgetsFilter,
  UpdateBudgetRequest,
  toBudgetView,
} from '../contracts/budget.contracts';

// Orchestration only — the future AI Layer will call this surface, never
// BudgetService or the repositories directly. Recommendations are only wired
// into `list` for now (GET /budgets) — POST/PUT stay unchanged, approved to
// keep this iteration scoped.
@Injectable()
export class BudgetManagementCapability {
  constructor(
    private readonly budgetService: BudgetService,
    private readonly recommendationService: RecommendationService,
  ) {}

  async create(userId: string, request: CreateBudgetRequest): Promise<BudgetView> {
    const budget = await this.budgetService.create(userId, request);
    const consumption = await this.budgetService.calculateConsumption(userId, budget);
    return toBudgetView(budget, consumption);
  }

  async updateLimit(userId: string, budgetId: string, request: UpdateBudgetRequest): Promise<BudgetView> {
    const budget = await this.budgetService.updateLimit(userId, budgetId, request.limitAmount);
    const consumption = await this.budgetService.calculateConsumption(userId, budget);
    return toBudgetView(budget, consumption);
  }

  async list(userId: string, filter: ListBudgetsFilter): Promise<WithRecommendations<BudgetResult>> {
    const budgets = await this.budgetService.list(userId, filter);
    const consumptionByBudgetId = await this.budgetService.calculateConsumptionBatch(userId, budgets);
    const views = budgets.map((budget) => toBudgetView(budget, consumptionByBudgetId.get(budget.id)!));

    const totalBudget = views.reduce((sum, v) => sum + v.limitAmount, 0);
    const remainingBudget = views.reduce((sum, v) => sum + v.remainingAmount, 0);
    const totalConsumed = views.reduce((sum, v) => sum + v.consumedAmount, 0);
    const utilization = totalBudget > 0 ? round2((totalConsumed / totalBudget) * 100) : 0;

    const result: BudgetResult = { budgets: views, totalBudget, remainingBudget, utilization };
    const recommendations = this.recommendationService.generateForBudgets(views);

    return new WithRecommendations(result, recommendations);
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
