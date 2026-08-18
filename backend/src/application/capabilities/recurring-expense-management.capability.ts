import { Injectable } from '@nestjs/common';
import { RecurringExpenseService } from '../services/recurring-expense.service';
import {
  CreateRecurringExpenseRequest,
  ListRecurringExpensesResult,
  RecurringExpenseView,
  UpdateRecurringExpenseRequest,
  toRecurringExpenseView,
} from '../contracts/recurring-expense.contracts';

// Orchestration only — surface for the future AI Layer and the frontend.
// Phase 3.4 — full CRUD, all business rules live in RecurringExpenseService.
@Injectable()
export class RecurringExpenseManagementCapability {
  constructor(private readonly recurringExpenseService: RecurringExpenseService) {}

  async list(userId: string): Promise<ListRecurringExpensesResult> {
    const recurringExpenses = await this.recurringExpenseService.list(userId);
    return { recurringExpenses: recurringExpenses.map(toRecurringExpenseView) };
  }

  async create(userId: string, request: CreateRecurringExpenseRequest): Promise<RecurringExpenseView> {
    const recurringExpense = await this.recurringExpenseService.create(userId, request);
    return toRecurringExpenseView(recurringExpense);
  }

  async update(userId: string, id: string, request: UpdateRecurringExpenseRequest): Promise<RecurringExpenseView> {
    const recurringExpense = await this.recurringExpenseService.update(userId, id, request);
    return toRecurringExpenseView(recurringExpense);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.recurringExpenseService.delete(userId, id);
  }
}
