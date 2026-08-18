import { Body, Controller, Delete, Get, Param, Post, Put, Req } from '@nestjs/common';
import { RecurringExpenseManagementCapability } from '../../application/capabilities/recurring-expense-management.capability';
import { RequestWithUser } from '../../common/request-with-user';
import { CreateRecurringExpenseDto } from '../dto/create-recurring-expense.dto';
import { UpdateRecurringExpenseDto } from '../dto/update-recurring-expense.dto';

// Thin Communication Layer. Phase 3.4 — full CRUD, no filter/pagination
// (approved spec — templates are few by nature). No business logic lives
// here (see CLAUDE.md architecture rules). DELETE follows this project's
// real convention: 200 with `data: null`, not 204.
@Controller('recurring-expenses')
export class RecurringExpensesController {
  constructor(private readonly recurringExpenseManagement: RecurringExpenseManagementCapability) {}

  @Get()
  async list(@Req() req: RequestWithUser) {
    return this.recurringExpenseManagement.list(req.userId);
  }

  @Post()
  async create(@Req() req: RequestWithUser, @Body() dto: CreateRecurringExpenseDto) {
    return this.recurringExpenseManagement.create(req.userId, dto);
  }

  @Put(':id')
  async update(@Req() req: RequestWithUser, @Param('id') id: string, @Body() dto: UpdateRecurringExpenseDto) {
    return this.recurringExpenseManagement.update(req.userId, id, dto);
  }

  @Delete(':id')
  async remove(@Req() req: RequestWithUser, @Param('id') id: string) {
    await this.recurringExpenseManagement.delete(req.userId, id);
    return null;
  }
}
