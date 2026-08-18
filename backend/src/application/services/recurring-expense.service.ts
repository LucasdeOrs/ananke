import { Inject, Injectable } from '@nestjs/common';
import { CategoryRepository } from '../../domain/category/category.repository';
import { RecurringExpense } from '../../domain/recurring-expense/recurring-expense.entity';
import { RecurringExpenseRepository } from '../../domain/recurring-expense/recurring-expense.repository';
import { DomainException } from '../../domain/shared/domain-exception';
import { CATEGORY_REPOSITORY, RECURRING_EXPENSE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { CreateRecurringExpenseRequest, UpdateRecurringExpenseRequest } from '../contracts/recurring-expense.contracts';

// Financial Core (Decision Engine) for recurring expense templates. Never
// materializes occurrences itself — that is
// RecurringExpenseMaterializationService's job (kept separate so template
// CRUD stays deterministic and free of period/date-math concerns).
@Injectable()
export class RecurringExpenseService {
  constructor(
    @Inject(RECURRING_EXPENSE_REPOSITORY) private readonly recurringExpenses: RecurringExpenseRepository,
    @Inject(CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
  ) {}

  async list(userId: string): Promise<RecurringExpense[]> {
    return this.recurringExpenses.listByUser(userId);
  }

  async create(userId: string, request: CreateRecurringExpenseRequest): Promise<RecurringExpense> {
    await this.assertCategoryExists(userId, request.categoryId);

    const recurringExpense = RecurringExpense.register({
      userId,
      categoryId: request.categoryId,
      description: request.description,
      amount: request.amount,
      frequency: request.frequency,
      startDate: new Date(request.startDate),
      merchant: request.merchant,
      endDate: request.endDate ? new Date(request.endDate) : undefined,
    });

    return this.recurringExpenses.save(recurringExpense);
  }

  async update(userId: string, id: string, patch: UpdateRecurringExpenseRequest): Promise<RecurringExpense> {
    const recurringExpense = await this.getOrThrow(userId, id);

    if (patch.categoryId !== undefined) {
      await this.assertCategoryExists(userId, patch.categoryId);
      recurringExpense.updateCategory(patch.categoryId);
    }
    if (patch.description !== undefined) {
      recurringExpense.updateDescription(patch.description);
    }
    if (patch.amount !== undefined) {
      recurringExpense.updateAmount(patch.amount);
    }
    if (patch.merchant !== undefined) {
      recurringExpense.updateMerchant(patch.merchant);
    }
    if (patch.endDate !== undefined) {
      recurringExpense.updateEndDate(patch.endDate ? new Date(patch.endDate) : undefined);
    }

    return this.recurringExpenses.update(recurringExpense);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.getOrThrow(userId, id);
    await this.recurringExpenses.delete(id, userId);
  }

  private async assertCategoryExists(userId: string, categoryId: string): Promise<void> {
    if (!categoryId) {
      throw new DomainException({
        code: 'CATEGORY_REQUIRED',
        message: 'A category is required to register a recurring expense.',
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

  private async getOrThrow(userId: string, id: string): Promise<RecurringExpense> {
    const recurringExpense = await this.recurringExpenses.findById(id, userId);
    if (!recurringExpense) {
      throw new DomainException({
        code: 'RECURRING_EXPENSE_NOT_FOUND',
        message: 'Recurring expense not found.',
        field: 'id',
      });
    }
    return recurringExpense;
  }
}
