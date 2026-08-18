import { randomUUID } from 'node:crypto';
import { DomainException } from '../shared/domain-exception';
import { Money } from '../shared/money.vo';

export interface RegisterGoalProps {
  userId: string;
  type: string;
  targetAmount: number;
  planningMonth: number;
  planningYear: number;
}

export interface RestoreGoalProps {
  id: string;
  userId: string;
  type: string;
  targetAmount: number;
  planningMonth: number;
  planningYear: number;
  createdAt: Date;
  updatedAt: Date;
}

// Phase 3.3 — CRUD only, deliberately minimal. `type` is a free-form string
// with no taxonomy (no enum, no closed list — approved Phase 3.3 decision)
// and carries no behavior here; nothing is calculated from it (no progress,
// no projectedCompletion, no integration with ProjectionService,
// Recommendations, Expenses, or Budgets). `type`/`planningMonth`/
// `planningYear` are immutable after creation — only `targetAmount` can be
// updated (approved decision, mirrors how Budget never lets categoryId/
// period be edited after creation).
export class Goal {
  private _targetAmount: Money;
  private _updatedAt: Date;

  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _type: string,
    private readonly _planningMonth: number,
    private readonly _planningYear: number,
    private readonly _createdAt: Date,
    targetAmount: Money,
    updatedAt: Date,
  ) {
    this._targetAmount = targetAmount;
    this._updatedAt = updatedAt;
  }

  static register(props: RegisterGoalProps): Goal {
    Goal.assertValidType(props.type);
    Goal.assertValidPlanningPeriod(props.planningMonth, props.planningYear);

    const now = new Date();
    return new Goal(
      randomUUID(),
      props.userId,
      props.type.trim(),
      props.planningMonth,
      props.planningYear,
      now,
      Money.create(props.targetAmount),
      now,
    );
  }

  static fromPersistence(props: RestoreGoalProps): Goal {
    return new Goal(
      props.id,
      props.userId,
      props.type,
      props.planningMonth,
      props.planningYear,
      props.createdAt,
      Money.create(props.targetAmount),
      props.updatedAt,
    );
  }

  updateTargetAmount(targetAmount: number): void {
    this._targetAmount = Money.create(targetAmount);
    this._updatedAt = new Date();
  }

  private static assertValidType(type: string): void {
    if (!type || !type.trim()) {
      throw new DomainException({
        code: 'INVALID_TYPE',
        message: 'Type must not be empty.',
        field: 'type',
      });
    }
    if (type.trim().length > 50) {
      throw new DomainException({
        code: 'INVALID_TYPE',
        message: 'Type must be at most 50 characters.',
        field: 'type',
      });
    }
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

  get type(): string {
    return this._type;
  }

  get targetAmount(): Money {
    return this._targetAmount;
  }

  get planningMonth(): number {
    return this._planningMonth;
  }

  get planningYear(): number {
    return this._planningYear;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }
}
