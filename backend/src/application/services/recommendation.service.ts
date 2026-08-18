import { Injectable } from '@nestjs/common';
import { CategoryProjection, ConfidenceLevel, Projection } from '../../domain/planning/projection.calculator';
import { Recommendation } from '../../domain/recommendation/recommendation.model';
import {
  buildSafeToSpendRecommendation,
  evaluateBudgetRecommendation,
  evaluateGoalRecommendation,
  shouldIncludeSafeToSpend,
} from '../../domain/recommendation/recommendation-rules';
import { Simulation } from '../../domain/simulation/simulation-impact.calculator';

// Recommendation Service (Financial Core / Domain Service per
// docs/Domain-model.md): transforms already-calculated financial state into
// structured recommendations. No I/O, no persistence — pure composition over
// the pure domain rules in domain/recommendation/recommendation-rules.ts.
@Injectable()
export class RecommendationService {
  generateForBudgets(categories: CategoryProjection[]): Recommendation[] {
    return categories
      .map((category) =>
        evaluateBudgetRecommendation({
          categoryId: category.categoryId,
          utilization: category.utilization,
          status: category.status,
        }),
      )
      .filter((recommendation): recommendation is Recommendation => recommendation !== null);
  }

  generateForProjection(projection: Projection): Recommendation[] {
    const recommendations: Recommendation[] = [];

    const goalRecommendation = evaluateGoalRecommendation({
      investmentTarget: projection.investmentTarget,
      projectedInvestment: projection.projectedInvestment,
    });
    if (goalRecommendation) {
      recommendations.push(goalRecommendation);
    }

    recommendations.push(...this.generateForBudgets(projection.categories));

    if (
      shouldIncludeSafeToSpend({
        existingRecommendations: recommendations,
        confidence: projection.confidence,
        safeSpendingLimit: projection.safeSpendingLimit,
      })
    ) {
      recommendations.push(buildSafeToSpendRecommendation());
    }

    return recommendations;
  }

  generateForSimulation(simulation: Simulation, confidence: ConfidenceLevel): Recommendation[] {
    const recommendations: Recommendation[] = [];

    if (simulation.budgetImpact) {
      const budgetRecommendation = evaluateBudgetRecommendation({
        categoryId: simulation.budgetImpact.categoryId,
        utilization: simulation.budgetImpact.utilizationAfter,
        status: simulation.budgetImpact.statusAfter,
      });
      if (budgetRecommendation) {
        recommendations.push(budgetRecommendation);
      }
    }

    const goalRecommendation = evaluateGoalRecommendation({
      investmentTarget: simulation.goalImpact.investmentTarget,
      projectedInvestment: simulation.goalImpact.projectedInvestmentAfter,
    });
    if (goalRecommendation) {
      recommendations.push(goalRecommendation);
    }

    if (
      shouldIncludeSafeToSpend({
        existingRecommendations: recommendations,
        confidence,
        safeSpendingLimit: simulation.after.safeSpendingLimit,
      })
    ) {
      recommendations.push(buildSafeToSpendRecommendation());
    }

    return recommendations;
  }
}
