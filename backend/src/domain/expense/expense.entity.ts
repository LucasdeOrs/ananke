import { randomUUID } from 'node:crypto';
import { DomainException } from '../shared/domain-exception';
import { Money } from '../shared/money.vo';

export interface RegisterExpenseProps {
  userId: string;
  categoryId: string;
  description: string;
  amount: number;
  occurredAt: Date;
  merchant?: string;
  paymentMethod?: string;
  notes?: string;
  source: string;
  // Both set only when this Expense is a materialized occurrence of a
  // RecurringExpense (Phase 3.4) — never set for a user-entered expense.
  // Passed together; callers never set only one.
  recurringExpenseId?: string;
  occurrenceDate?: Date;
}

export interface RestoreExpenseProps {
  id: string;
  userId: string;
  categoryId: string;
  description: string;
  amount: number;
  occurredAt: Date;
  merchant?: string | null;
  paymentMethod?: string | null;
  notes?: string | null;
  source: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  recurringExpenseId?: string | null;
  occurrenceDate?: Date | null;
}

// Expenses are immutable historical events whenever possible (docs/Domain-model.md).
// State changes go through explicit intention-revealing methods instead of
// direct property assignment, so every mutation stays validated in one place.
export class Expense {
  private _categoryId: string;
  private _description: string;
  private _amount: Money;
  private _occurredAt: Date;
  private _merchant?: string;
  private _paymentMethod?: string;
  private _notes?: string;
  private _updatedAt: Date;
  private _deletedAt?: Date;

  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _source: string,
    private readonly _createdAt: Date,
    private readonly _recurringExpenseId: string | undefined,
    private readonly _occurrenceDate: Date | undefined,
    props: {
      categoryId: string;
      description: string;
      amount: Money;
      occurredAt: Date;
      merchant?: string;
      paymentMethod?: string;
      notes?: string;
      updatedAt: Date;
      deletedAt?: Date;
    },
  ) {
    this._categoryId = props.categoryId;
    this._description = props.description;
    this._amount = props.amount;
    this._occurredAt = props.occurredAt;
    this._merchant = props.merchant;
    this._paymentMethod = props.paymentMethod;
    this._notes = props.notes;
    this._updatedAt = props.updatedAt;
    this._deletedAt = props.deletedAt;
  }

  static register(props: RegisterExpenseProps): Expense {
    if (!props.categoryId) {
      throw new DomainException({
        code: 'CATEGORY_REQUIRED',
        message: 'A category is required to register an expense.',
        field: 'categoryId',
      });
    }
    Expense.assertValidDescription(props.description);
    Expense.assertValidDate(props.occurredAt);

    const now = new Date();
    return new Expense(randomUUID(), props.userId, props.source, now, props.recurringExpenseId, props.occurrenceDate, {
      categoryId: props.categoryId,
      description: props.description.trim(),
      amount: Money.create(props.amount),
      occurredAt: props.occurredAt,
      merchant: props.merchant,
      paymentMethod: props.paymentMethod,
      notes: props.notes,
      updatedAt: now,
    });
  }

  static fromPersistence(props: RestoreExpenseProps): Expense {
    return new Expense(
      props.id,
      props.userId,
      props.source,
      props.createdAt,
      props.recurringExpenseId ?? undefined,
      props.occurrenceDate ?? undefined,
      {
        categoryId: props.categoryId,
        description: props.description,
        amount: Money.create(props.amount),
        occurredAt: props.occurredAt,
        merchant: props.merchant ?? undefined,
        paymentMethod: props.paymentMethod ?? undefined,
        notes: props.notes ?? undefined,
        updatedAt: props.updatedAt,
        deletedAt: props.deletedAt ?? undefined,
      },
    );
  }

  updateDescription(description: string): void {
    Expense.assertValidDescription(description);
    this._description = description.trim();
    this.touch();
  }

  updateAmount(amount: number): void {
    this._amount = Money.create(amount);
    this.touch();
  }

  updateCategory(categoryId: string): void {
    if (!categoryId) {
      throw new DomainException({
        code: 'CATEGORY_REQUIRED',
        message: 'A category is required to register an expense.',
        field: 'categoryId',
      });
    }
    this._categoryId = categoryId;
    this.touch();
  }

  updateMerchant(merchant?: string): void {
    this._merchant = merchant;
    this.touch();
  }

  updatePaymentMethod(paymentMethod?: string): void {
    this._paymentMethod = paymentMethod;
    this.touch();
  }

  updateNotes(notes?: string): void {
    this._notes = notes;
    this.touch();
  }

  updateOccurredAt(occurredAt: Date): void {
    Expense.assertValidDate(occurredAt);
    this._occurredAt = occurredAt;
    this.touch();
  }

  markDeleted(): void {
    if (this._deletedAt) {
      return;
    }
    this._deletedAt = new Date();
    this.touch();
  }

  private touch(): void {
    this._updatedAt = new Date();
  }

  private static assertValidDescription(description: string): void {
    if (!description || !description.trim()) {
      throw new DomainException({
        code: 'INVALID_DESCRIPTION',
        message: 'Description must not be empty.',
        field: 'description',
      });
    }
  }

  private static assertValidDate(date: Date): void {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      throw new DomainException({
        code: 'INVALID_DATE',
        message: 'occurredAt must be a valid date.',
        field: 'occurredAt',
      });
    }
  }

  get id(): string {
    return this._id;
  }

  get userId(): string {
    return this._userId;
  }

  get categoryId(): string {
    return this._categoryId;
  }

  get description(): string {
    return this._description;
  }

  get amount(): Money {
    return this._amount;
  }

  get occurredAt(): Date {
    return this._occurredAt;
  }

  get merchant(): string | undefined {
    return this._merchant;
  }

  get paymentMethod(): string | undefined {
    return this._paymentMethod;
  }

  get notes(): string | undefined {
    return this._notes;
  }

  get source(): string {
    return this._source;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get deletedAt(): Date | undefined {
    return this._deletedAt;
  }

  get isDeleted(): boolean {
    return this._deletedAt !== undefined;
  }

  get recurringExpenseId(): string | undefined {
    return this._recurringExpenseId;
  }

  get occurrenceDate(): Date | undefined {
    return this._occurrenceDate;
  }
}
