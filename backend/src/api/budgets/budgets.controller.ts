import { Body, Controller, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import { BudgetManagementCapability } from '../../application/capabilities/budget-management.capability';
import { RequestWithUser } from '../../common/request-with-user';
import { CreateBudgetDto } from '../dto/create-budget.dto';
import { ListBudgetsQueryDto } from '../dto/list-budgets.query.dto';
import { UpdateBudgetDto } from '../dto/update-budget.dto';

// Thin Communication Layer — validate, call one capability, return its result.
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetManagement: BudgetManagementCapability) {}

  @Post()
  async create(@Req() req: RequestWithUser, @Body() dto: CreateBudgetDto) {
    return this.budgetManagement.create(req.userId, dto);
  }

  @Put(':id')
  async update(@Req() req: RequestWithUser, @Param('id') id: string, @Body() dto: UpdateBudgetDto) {
    return this.budgetManagement.updateLimit(req.userId, id, dto);
  }

  @Get()
  async list(@Req() req: RequestWithUser, @Query() query: ListBudgetsQueryDto) {
    return this.budgetManagement.list(req.userId, query);
  }
}
