import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import { GoalManagementCapability } from '../../application/capabilities/goal-management.capability';
import { RequestWithUser } from '../../common/request-with-user';
import { CreateGoalDto } from '../dto/create-goal.dto';
import { PeriodQueryDto } from '../dto/period.query.dto';
import { UpdateGoalDto } from '../dto/update-goal.dto';

// Thin Communication Layer. Phase 3.3 — full CRUD. No business logic lives
// here (see CLAUDE.md architecture rules). DELETE follows this project's
// real convention (confirmed in expenses.e2e-spec.ts/categories.e2e-spec.ts):
// 200 with `data: null`, not 204.
@Controller('goals')
export class GoalsController {
  constructor(private readonly goalManagement: GoalManagementCapability) {}

  @Get()
  async list(@Req() req: RequestWithUser, @Query() query: PeriodQueryDto) {
    return this.goalManagement.list(req.userId, query.month, query.year);
  }

  @Post()
  async create(@Req() req: RequestWithUser, @Body() dto: CreateGoalDto) {
    return this.goalManagement.create(req.userId, dto);
  }

  @Put(':id')
  async update(@Req() req: RequestWithUser, @Param('id') id: string, @Body() dto: UpdateGoalDto) {
    return this.goalManagement.update(req.userId, id, dto.targetAmount);
  }

  @Delete(':id')
  async remove(@Req() req: RequestWithUser, @Param('id') id: string) {
    await this.goalManagement.delete(req.userId, id);
    return null;
  }
}
