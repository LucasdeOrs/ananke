import { Controller, Get, Query, Req } from '@nestjs/common';
import { FinancialInsightsCapability } from '../../application/capabilities/financial-insights.capability';
import { RequestWithUser } from '../../common/request-with-user';
import { PeriodQueryDto } from '../dto/period.query.dto';

// Thin Communication Layer. Phase 3.6 — the three routes docs/API-specification.md
// already sketched as "not implemented in this phase": monthly, weekly,
// categories. Read-only, nothing here mutates anything.
@Controller('insights')
export class InsightsController {
  constructor(private readonly financialInsights: FinancialInsightsCapability) {}

  @Get('monthly')
  async getMonthly(@Req() req: RequestWithUser, @Query() query: PeriodQueryDto) {
    return this.financialInsights.getMonthlySummary(req.userId, query.month, query.year);
  }

  @Get('categories')
  async getCategories(@Req() req: RequestWithUser, @Query() query: PeriodQueryDto) {
    return this.financialInsights.getCategoryBreakdown(req.userId, query.month, query.year);
  }

  @Get('weekly')
  async getWeekly(@Req() req: RequestWithUser) {
    return this.financialInsights.getWeeklySummary(req.userId);
  }
}
