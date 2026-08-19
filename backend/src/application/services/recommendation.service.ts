import { Injectable } from '@nestjs/common';
import { CategoryProjection, ConfidenceLevel, Projection } from '../../domain/planning/projection.calculator';
import { calculateSpendingPace } from '../../domain/planning/spending-pace.calculator';
import { Recommendation } from '../../domain/recommendation/recommendation.model';
import {
  buildSafeToSpendRecommendation,
  evaluateBudgetRecommendation,
  evaluateGoalRecommendation,
  evaluateSpendingPaceRecommendation,
  shouldIncludeSafeToSpend,
} from '../../domain/recommendation/recommendation-rules';
import { Simulation } from '../../domain/simulation/simulation-impact.calculator';
import { PlanningPeriod } from '../contracts/planning.contracts';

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

  generateForProjection(projection: Projection, period: PlanningPeriod): Recommendation[] {
    const recommendations: Recommendation[] = [];

    const goalRecommendation = evaluateGoalRecommendation({
      investmentTarget: projection.investmentTarget,
      projectedInvestment: projection.projectedInvestment,
    });
    if (goalRecommendation) {
      recommendations.push(goalRecommendation);
    }

    const paceRecommendation = this.evaluateSpendingPace(projection, period);
    if (paceRecommendation) {
      recommendations.push(paceRecommendation);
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

  // Pace extrapolation only means something for the period actually in
  // progress right now — a past period's total is already final, and a
  // future period has no expenses yet to extrapolate from.
  private evaluateSpendingPace(projection: Projection, period: PlanningPeriod): Recommendation | null {
    const today = new Date();
    const isCurrentPeriod = period.month === today.getUTCMonth() + 1 && period.year === today.getUTCFullYear();
    if (!isCurrentPeriod) {
      return null;
    }

    const daysElapsed = today.getUTCDate();
    const daysInMonth = new Date(Date.UTC(period.year, period.month, 0)).getUTCDate();

    const pace = calculateSpendingPace({
      totalSpent: projection.totalSpent,
      monthlyIncome: projection.monthlyIncome,
      daysElapsed,
      daysInMonth,
    });

    return evaluateSpendingPaceRecommendation({
      investmentTarget: projection.investmentTarget,
      projectedInvestment: projection.projectedInvestment,
      extrapolatedInvestment: pace.extrapolatedInvestment,
      daysElapsed,
    });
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
