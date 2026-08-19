import { Injectable } from '@nestjs/common';
import { WithRecommendations } from '../../common/with-recommendations';
import { ProjectionService } from '../services/projection.service';
import { RecommendationService } from '../services/recommendation.service';
import { ProjectionResult, SafeToSpendResult, toProjectionResult } from '../contracts/planning.contracts';

// Orchestration only — surface for the future AI Layer. Shapes the single
// underlying Projection into the two response views documented for this
// iteration (a "/summary" view is deferred to Insights). The ad-hoc
// `warnings: string[]` this used to compute has been replaced by the real
// Recommendation Engine.
@Injectable()
export class FinancialPlanningCapability {
  constructor(
    private readonly projectionService: ProjectionService,
    private readonly recommendationService: RecommendationService,
  ) {}

  async getProjection(
    userId: string,
    month?: number,
    year?: number,
  ): Promise<WithRecommendations<ProjectionResult>> {
    const { period, projection } = await this.projectionService.project(userId, month, year);

    const result: ProjectionResult = toProjectionResult(period, projection);

    const recommendations = this.recommendationService.generateForProjection(projection, period);

    return new WithRecommendations(result, recommendations);
  }

  async getSafeToSpend(
    userId: string,
    month?: number,
    year?: number,
  ): Promise<WithRecommendations<SafeToSpendResult>> {
    const { period, projection } = await this.projectionService.project(userId, month, year);

    const result: SafeToSpendResult = {
      period,
      safeSpendingLimit: projection.safeSpendingLimit,
      projectedInvestment: projection.projectedInvestment,
      projectedBalance: projection.remainingBalance,
      confidence: projection.confidence,
    };

    const recommendations = this.recommendationService.generateForProjection(projection, period);

    return new WithRecommendations(result, recommendations);
  }
}
