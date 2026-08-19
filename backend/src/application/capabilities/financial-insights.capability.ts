import { Injectable } from '@nestjs/common';
import { WithRecommendations } from '../../common/with-recommendations';
import {
  CategoryBreakdownResult,
  MonthlyInsightsResult,
  WeeklyInsightsResult,
  toCategoryBreakdownResult,
  toMonthlyInsightsResult,
  toWeeklyInsightsResult,
} from '../contracts/insights.contracts';
import { InsightsService } from '../services/insights.service';
import { RecommendationService } from '../services/recommendation.service';

// Orchestration only — surface for the future AI Layer and the frontend.
// Phase 3.6 — read-only, nothing here is ever persisted (Capability 5,
// docs/Capabilities-specification.md).
@Injectable()
export class FinancialInsightsCapability {
  constructor(
    private readonly insightsService: InsightsService,
    private readonly recommendationService: RecommendationService,
  ) {}

  async getMonthlySummary(
    userId: string,
    month?: number,
    year?: number,
  ): Promise<WithRecommendations<MonthlyInsightsResult>> {
    const summary = await this.insightsService.getMonthlySummary(userId, month, year);
    const recommendations = this.recommendationService.generateForProjection(summary.projection, summary.period);
    return new WithRecommendations(toMonthlyInsightsResult(summary), recommendations);
  }

  async getCategoryBreakdown(userId: string, month?: number, year?: number): Promise<CategoryBreakdownResult> {
    const breakdown = await this.insightsService.getCategoryBreakdown(userId, month, year);
    return toCategoryBreakdownResult(breakdown);
  }

  async getWeeklySummary(userId: string): Promise<WeeklyInsightsResult> {
    const summary = await this.insightsService.getWeeklySummary(userId);
    return toWeeklyInsightsResult(summary);
  }
}
