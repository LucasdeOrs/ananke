import { Controller, Get, Query, Req } from '@nestjs/common';
import { FinancialPlanningCapability } from '../../application/capabilities/financial-planning.capability';
import { RequestWithUser } from '../../common/request-with-user';
import { PeriodQueryDto } from '../dto/period.query.dto';

// Thin Communication Layer. No REST paths were documented for Financial
// Planning in docs/API-specification.md — these were approved for this
// iteration, mirroring the /insights/* naming pattern already in that doc.
@Controller('planning')
export class PlanningController {
  constructor(private readonly financialPlanning: FinancialPlanningCapability) {}

  @Get('projection')
  async getProjection(@Req() req: RequestWithUser, @Query() query: PeriodQueryDto) {
    return this.financialPlanning.getProjection(req.userId, query.month, query.year);
  }

  @Get('safe-to-spend')
  async getSafeToSpend(@Req() req: RequestWithUser, @Query() query: PeriodQueryDto) {
    return this.financialPlanning.getSafeToSpend(req.userId, query.month, query.year);
  }
}
