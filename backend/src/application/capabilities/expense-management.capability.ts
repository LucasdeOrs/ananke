import { Injectable } from '@nestjs/common';
import { Expense } from '../../domain/expense/expense.entity';
import { ExpenseListFilter } from '../../domain/expense/expense.repository';
import { BudgetService } from '../services/budget.service';
import { ExpenseService } from '../services/expense.service';
import { ProjectionService } from '../services/projection.service';
import { toBudgetView } from '../contracts/budget.contracts';
import { toProjectionResult } from '../contracts/planning.contracts';
import {
  ExpenseRequest,
  ExpenseResult,
  ExpenseView,
  ListExpensesResult,
  UpdateExpenseRequest,
} from '../contracts/expense.contracts';

// Orchestration only — this is the surface a future AI Layer will call.
// It never contains business rules; those live in ExpenseService / Expense.
// register/update also compose BudgetService + ProjectionService (both
// Financial Core) to report the expense's effect on its budget and on the
// period's projection — recommendations are intentionally NOT generated
// here (approved decision: Expense Management stays separate from the
// Recommendation Engine for this iteration).
@Injectable()
export class ExpenseManagementCapability {
  constructor(
    private readonly expenseService: ExpenseService,
    private readonly budgetService: BudgetService,
    private readonly projectionService: ProjectionService,
  ) {}

  async register(userId: string, request: ExpenseRequest): Promise<ExpenseResult> {
    const expense = await this.expenseService.register(userId, request);
    return this.toResult(userId, expense);
  }

  async update(userId: string, expenseId: string, request: UpdateExpenseRequest): Promise<ExpenseResult> {
    const expense = await this.expenseService.update(userId, expenseId, request);
    return this.toResult(userId, expense);
  }

  async delete(userId: string, expenseId: string): Promise<void> {
    await this.expenseService.softDelete(userId, expenseId);
  }

  async list(userId: string, filter: ExpenseListFilter): Promise<ListExpensesResult> {
    const { items, total } = await this.expenseService.list(userId, filter);
    return { items: items.map(toView), total };
  }

  private async toResult(userId: string, expense: Expense): Promise<ExpenseResult> {
    // The period the expense actually falls in — not "today" — so a
    // backdated expense recalculates the budget/projection it really
    // affects, not the current month's.
    const month = expense.occurredAt.getUTCMonth() + 1;
    const year = expense.occurredAt.getUTCFullYear();

    const [updatedBudget, { period, projection }] = await Promise.all([
      this.findUpdatedBudget(userId, expense.categoryId, month, year),
      this.projectionService.project(userId, month, year),
    ]);

    return {
      expense: toView(expense),
      updatedBudget,
      updatedProjection: toProjectionResult(period, projection),
    };
  }

  private async findUpdatedBudget(userId: string, categoryId: string, month: number, year: number) {
    const budgets = await this.budgetService.list(userId, { month, year, categoryId });
    const budget = budgets[0];
    if (!budget) {
      return null;
    }
    const consumption = await this.budgetService.calculateConsumption(userId, budget);
    return toBudgetView(budget, consumption);
  }
}

function toView(expense: Expense): ExpenseView {
  return {
    id: expense.id,
    description: expense.description,
    amount: expense.amount.value,
    categoryId: expense.categoryId,
    merchant: expense.merchant,
    paymentMethod: expense.paymentMethod,
    occurredAt: expense.occurredAt.toISOString(),
    notes: expense.notes,
    createdAt: expense.createdAt.toISOString(),
    updatedAt: expense.updatedAt.toISOString(),
  };
}
