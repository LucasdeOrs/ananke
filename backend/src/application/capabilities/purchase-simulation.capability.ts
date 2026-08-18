import { Injectable } from '@nestjs/common';
import { WithRecommendations } from '../../common/with-recommendations';
import { SimulationService } from '../services/simulation.service';
import { RecommendationService } from '../services/recommendation.service';
import { SimulationRequest, SimulationResult } from '../contracts/simulation.contracts';

// Orchestration only — surface for the future AI Layer. Shapes the domain
// Simulation into the SimulationResult contract; nothing is persisted here
// or anywhere downstream.
@Injectable()
export class PurchaseSimulationCapability {
  constructor(
    private readonly simulationService: SimulationService,
    private readonly recommendationService: RecommendationService,
  ) {}

  async simulate(userId: string, request: SimulationRequest): Promise<WithRecommendations<SimulationResult>> {
    const { simulation, confidence } = await this.simulationService.simulate(userId, request);

    const result: SimulationResult = {
      amount: simulation.amount,
      description: request.description,
      categoryId: request.categoryId,
      affordable: simulation.affordable,
      before: simulation.before,
      after: simulation.after,
      projectedBudget: simulation.budgetImpact,
      projectedInvestment: simulation.after.projectedInvestment,
      projectedGoals: simulation.goalImpact,
      financialImpact: simulation.financialImpact,
    };

    const recommendations = this.recommendationService.generateForSimulation(simulation, confidence);

    return new WithRecommendations(result, recommendations);
  }
}
