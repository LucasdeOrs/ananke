import { Inject, Injectable } from '@nestjs/common';
import { CategoryRepository } from '../../domain/category/category.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { Expense } from '../../domain/expense/expense.entity';
import { ExpenseListFilter, ExpenseListResult, ExpenseRepository } from '../../domain/expense/expense.repository';
import { CATEGORY_REPOSITORY, EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { ExpenseRequest, UpdateExpenseRequest } from '../contracts/expense.contracts';
import { CategoryCorrectionService } from './category-correction.service';
import { RecurringExpenseMaterializationService } from './recurring-expense-materialization.service';

// Financial Core (Decision Engine) for expenses: deterministic, no framework
// concerns beyond DI, no knowledge of HTTP or the AI layer.
@Injectable()
export class ExpenseService {
  constructor(
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    @Inject(CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
    private readonly materialization: RecurringExpenseMaterializationService,
    private readonly categoryCorrections: CategoryCorrectionService,
  ) {}

  async register(userId: string, request: ExpenseRequest): Promise<Expense> {
    await this.assertCategoryExists(userId, request.categoryId);

    const expense = Expense.register({
      userId,
      categoryId: request.categoryId,
      description: request.description,
      amount: request.amount,
      occurredAt: new Date(request.occurredAt),
      merchant: request.merchant,
      paymentMethod: request.paymentMethod,
      notes: request.notes,
      source: 'api',
    });

    return this.expenses.save(expense);
  }

  async update(userId: string, expenseId: string, patch: UpdateExpenseRequest): Promise<Expense> {
    const expense = await this.getActiveOrThrow(userId, expenseId);
    const previousCategoryId = expense.categoryId;
    const merchant = expense.merchant ?? null;

    if (patch.categoryId !== undefined) {
      await this.assertCategoryExists(userId, patch.categoryId);
      expense.updateCategory(patch.categoryId);
    }
    if (patch.description !== undefined) {
      expense.updateDescription(patch.description);
    }
    if (patch.amount !== undefined) {
      expense.updateAmount(patch.amount);
    }
    if (patch.merchant !== undefined) {
      expense.updateMerchant(patch.merchant);
    }
    if (patch.paymentMethod !== undefined) {
      expense.updatePaymentMethod(patch.paymentMethod);
    }
    if (patch.notes !== undefined) {
      expense.updateNotes(patch.notes);
    }
    if (patch.occurredAt !== undefined) {
      expense.updateOccurredAt(new Date(patch.occurredAt));
    }

    const updated = await this.expenses.update(expense);

    if (patch.categoryId !== undefined && patch.categoryId !== previousCategoryId) {
      await this.categoryCorrections.record(userId, merchant, previousCategoryId, patch.categoryId);
    }

    return updated;
  }

  async softDelete(userId: string, expenseId: string): Promise<void> {
    const expense = await this.getActiveOrThrow(userId, expenseId);
    expense.markDeleted();
    await this.expenses.update(expense);
  }

  async list(userId: string, filter: ExpenseListFilter): Promise<ExpenseListResult> {
    // Only a specific period can be materialized (occurrenceDate math needs
    // a month/year) — an all-time listing (no month/year filter) intentionally
    // skips materialization rather than backfilling every period at once.
    if (filter.month && filter.year) {
      await this.materialization.ensureMaterialized(userId, filter.month, filter.year);
    }
    return this.expenses.list(userId, filter);
  }

  private async assertCategoryExists(userId: string, categoryId: string): Promise<void> {
    if (!categoryId) {
      throw new DomainException({
        code: 'CATEGORY_REQUIRED',
        message: 'A category is required to register an expense.',
        field: 'categoryId',
      });
    }
    const category = await this.categories.findById(categoryId, userId);
    if (!category) {
      throw new DomainException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'The specified category does not exist.',
        field: 'categoryId',
      });
    }
  }

  private async getActiveOrThrow(userId: string, expenseId: string): Promise<Expense> {
    const expense = await this.expenses.findById(expenseId, userId);
    if (!expense) {
      throw new DomainException({
        code: 'EXPENSE_NOT_FOUND',
        message: 'Expense not found.',
        field: 'expenseId',
      });
    }
    return expense;
  }
}
