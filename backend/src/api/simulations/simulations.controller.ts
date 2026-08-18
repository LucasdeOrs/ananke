import { Body, Controller, Post, Req, UseInterceptors } from '@nestjs/common';
import { PurchaseSimulationCapability } from '../../application/capabilities/purchase-simulation.capability';
import { IdempotencyInterceptor } from '../../common/idempotency.interceptor';
import { RequestWithUser } from '../../common/request-with-user';
import { CreateSimulationDto } from '../dto/create-simulation.dto';

// Thin Communication Layer — docs/API-specification.md: POST /api/v1/simulations.
// Nothing is persisted; this always simulates against the current period.
@Controller('simulations')
export class SimulationsController {
  constructor(private readonly purchaseSimulation: PurchaseSimulationCapability) {}

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  async create(@Req() req: RequestWithUser, @Body() dto: CreateSimulationDto) {
    return this.purchaseSimulation.simulate(req.userId, dto);
  }
}
