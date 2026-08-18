import { randomUUID } from 'node:crypto';
import { DomainException } from '../shared/domain-exception';
import { Money } from '../shared/money.vo';

// Phase 3.4 — only "monthly" is implemented. Kept as a whitelist (not a
// Prisma enum) so a future frequency needs only a code change, never a
// migration.
export const SUPPORTED_FREQUENCIES = ['monthly'] as const;
export type RecurringExpenseFrequency = (typeof SUPPORTED_FREQUENCIES)[number];

export interface RegisterRecurringExpenseProps {
  userId: string;
  categoryId: string;
  description: string;
  amount: number;
  frequency: string;
  startDate: Date;
  merchant?: string;
  endDate?: Date;
}

export interface RestoreRecurringExpenseProps {
  id: string;
  userId: string;
  categoryId: string;
  description: string;
  amount: number;
  frequency: string;
  startDate: Date;
  merchant?: string | null;
  endDate?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// A "template" only — never generates an occurrence itself (that is
// RecurringExpenseMaterializationService's job). `frequency`/`startDate`
// are immutable after creation (only `updateEndDate` exists for the
// schedule) — changing them post-creation would create ambiguity about
// which already-materialized Expenses belong to the old vs. new schedule
// (approved Phase 3.4 decision, same reasoning as Budget never letting
// category/period be edited).
export class RecurringExpense {
  private _categoryId: string;
  private _description: string;
  private _amount: Money;
  private _merchant?: string;
  private _endDate?: Date;
  private _updatedAt: Date;

  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _frequency: RecurringExpenseFrequency,
    private readonly _startDate: Date,
    private readonly _createdAt: Date,
    props: {
      categoryId: string;
      description: string;
      amount: Money;
      merchant?: string;
      endDate?: Date;
      updatedAt: Date;
    },
  ) {
    this._categoryId = props.categoryId;
    this._description = props.description;
    this._amount = props.amount;
    this._merchant = props.merchant;
    this._endDate = props.endDate;
    this._updatedAt = props.updatedAt;
  }

  static register(props: RegisterRecurringExpenseProps): RecurringExpense {
    if (!props.categoryId) {
      throw new DomainException({
        code: 'CATEGORY_REQUIRED',
        message: 'A category is required to register a recurring expense.',
        field: 'categoryId',
      });
    }
    RecurringExpense.assertValidDescription(props.description);
    const frequency = RecurringExpense.assertValidFrequency(props.frequency);
    RecurringExpense.assertValidDate(props.startDate, 'startDate');
    if (props.endDate) {
      RecurringExpense.assertValidDate(props.endDate, 'endDate');
      RecurringExpense.assertEndDateNotBeforeStart(props.startDate, props.endDate);
    }

    const now = new Date();
    return new RecurringExpense(randomUUID(), props.userId, frequency, props.startDate, now, {
      categoryId: props.categoryId,
      description: props.description.trim(),
      amount: Money.create(props.amount),
      merchant: props.merchant,
      endDate: props.endDate,
      updatedAt: now,
    });
  }

  static fromPersistence(props: RestoreRecurringExpenseProps): RecurringExpense {
    return new RecurringExpense(
      props.id,
      props.userId,
      props.frequency as RecurringExpenseFrequency,
      props.startDate,
      props.createdAt,
      {
        categoryId: props.categoryId,
        description: props.description,
        amount: Money.create(props.amount),
        merchant: props.merchant ?? undefined,
        endDate: props.endDate ?? undefined,
        updatedAt: props.updatedAt,
      },
    );
  }

  updateDescription(description: string): void {
    RecurringExpense.assertValidDescription(description);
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
        message: 'A category is required to register a recurring expense.',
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

  updateEndDate(endDate?: Date): void {
    if (endDate) {
      RecurringExpense.assertValidDate(endDate, 'endDate');
      RecurringExpense.assertEndDateNotBeforeStart(this._startDate, endDate);
    }
    this._endDate = endDate;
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

  private static assertValidFrequency(frequency: string): RecurringExpenseFrequency {
    if (!SUPPORTED_FREQUENCIES.includes(frequency as RecurringExpenseFrequency)) {
      throw new DomainException({
        code: 'INVALID_FREQUENCY',
        message: `frequency must be one of: ${SUPPORTED_FREQUENCIES.join(', ')}.`,
        field: 'frequency',
      });
    }
    return frequency as RecurringExpenseFrequency;
  }

  private static assertValidDate(date: Date, field: string): void {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      throw new DomainException({
        code: 'INVALID_DATE',
        message: `${field} must be a valid date.`,
        field,
      });
    }
  }

  private static assertEndDateNotBeforeStart(startDate: Date, endDate: Date): void {
    if (endDate.getTime() < startDate.getTime()) {
      throw new DomainException({
        code: 'INVALID_DATE',
        message: 'endDate must not be before startDate.',
        field: 'endDate',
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

  get merchant(): string | undefined {
    return this._merchant;
  }

  get frequency(): RecurringExpenseFrequency {
    return this._frequency;
  }

  get startDate(): Date {
    return this._startDate;
  }

  get endDate(): Date | undefined {
    return this._endDate;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }
}
