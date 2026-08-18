import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req, UseInterceptors } from '@nestjs/common';
import { ExpenseManagementCapability } from '../../application/capabilities/expense-management.capability';
import { IdempotencyInterceptor } from '../../common/idempotency.interceptor';
import { RequestWithUser } from '../../common/request-with-user';
import { CreateExpenseDto } from '../dto/create-expense.dto';
import { ListExpensesQueryDto } from '../dto/list-expenses.query.dto';
import { UpdateExpenseDto } from '../dto/update-expense.dto';

// Thin Communication Layer: validate → call one capability → shape the HTTP
// response. No business logic lives here (see CLAUDE.md architecture rules).
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expenseManagement: ExpenseManagementCapability) {}

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  async create(@Req() req: RequestWithUser, @Body() dto: CreateExpenseDto) {
    // Full ExpenseResult ({expense, updatedBudget, updatedProjection}) —
    // approved contract change so the frontend can update expense list,
    // budget and projected balance from a single write, without extra
    // round-trips. Supersedes the old {expenseId} shape from
    // docs/API-specification.md's Create Expense example.
    return this.expenseManagement.register(req.userId, dto);
  }

  @Put(':id')
  async update(@Req() req: RequestWithUser, @Param('id') id: string, @Body() dto: UpdateExpenseDto) {
    return this.expenseManagement.update(req.userId, id, dto);
  }

  @Delete(':id')
  async remove(@Req() req: RequestWithUser, @Param('id') id: string) {
    await this.expenseManagement.delete(req.userId, id);
    return null;
  }

  @Get()
  async list(@Req() req: RequestWithUser, @Query() query: ListExpensesQueryDto) {
    return this.expenseManagement.list(req.userId, query);
  }
}
