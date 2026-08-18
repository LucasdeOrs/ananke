import { randomUUID } from 'node:crypto';
import { DomainException } from '../shared/domain-exception';
import { Money } from '../shared/money.vo';

export interface RegisterBudgetProps {
  userId: string;
  categoryId: string;
  planningMonth: number;
  planningYear: number;
  limitAmount: number;
}

export interface RestoreBudgetProps {
  id: string;
  userId: string;
  categoryId: string;
  planningMonth: number;
  planningYear: number;
  limitAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

// A Budget only ever holds its limit — consumption, remaining amount and
// status are always derived from Expenses (docs/Domain-model.md), never
// stored or set here.
export class Budget {
  private _limitAmount: Money;
  private _updatedAt: Date;

  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _categoryId: string,
    private readonly _planningMonth: number,
    private readonly _planningYear: number,
    private readonly _createdAt: Date,
    limitAmount: Money,
    updatedAt: Date,
  ) {
    this._limitAmount = limitAmount;
    this._updatedAt = updatedAt;
  }

  static register(props: RegisterBudgetProps): Budget {
    if (!props.categoryId) {
      throw new DomainException({
        code: 'CATEGORY_REQUIRED',
        message: 'A category is required to create a budget.',
        field: 'categoryId',
      });
    }
    Budget.assertValidPlanningPeriod(props.planningMonth, props.planningYear);

    const now = new Date();
    return new Budget(
      randomUUID(),
      props.userId,
      props.categoryId,
      props.planningMonth,
      props.planningYear,
      now,
      Money.create(props.limitAmount),
      now,
    );
  }

  static fromPersistence(props: RestoreBudgetProps): Budget {
    return new Budget(
      props.id,
      props.userId,
      props.categoryId,
      props.planningMonth,
      props.planningYear,
      props.createdAt,
      Money.create(props.limitAmount),
      props.updatedAt,
    );
  }

  updateLimit(limitAmount: number): void {
    this._limitAmount = Money.create(limitAmount);
    this._updatedAt = new Date();
  }

  private static assertValidPlanningPeriod(month: number, year: number): void {
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new DomainException({
        code: 'INVALID_PLANNING_PERIOD',
        message: 'planningMonth must be an integer between 1 and 12.',
        field: 'planningMonth',
      });
    }
    if (!Number.isInteger(year) || year < 1) {
      throw new DomainException({
        code: 'INVALID_PLANNING_PERIOD',
        message: 'planningYear must be a positive integer.',
        field: 'planningYear',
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

  get planningMonth(): number {
    return this._planningMonth;
  }

  get planningYear(): number {
    return this._planningYear;
  }

  get limitAmount(): Money {
    return this._limitAmount;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }
}
