import { RecurringExpense } from './recurring-expense.entity';

export interface RecurringExpenseRepository {
  findById(id: string, userId: string): Promise<RecurringExpense | null>;
  listByUser(userId: string): Promise<RecurringExpense[]>;
  save(recurringExpense: RecurringExpense): Promise<RecurringExpense>;
  update(recurringExpense: RecurringExpense): Promise<RecurringExpense>;
  delete(id: string, userId: string): Promise<void>;
}
