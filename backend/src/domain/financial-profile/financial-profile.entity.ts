import { DomainException } from '../shared/domain-exception';

export interface RegisterFinancialProfileProps {
  id: string;
  userId: string;
  monthlyIncome: number;
  investmentGoal: number;
  currency: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

const MAX_CURRENCY_LENGTH = 10;
const MAX_TIMEZONE_LENGTH = 50;

// Represents the user's financial configuration (docs/Domain-model.md).
// There is exactly one per user, created alongside the user in prisma/seed.ts
// — there is no "create" operation in the application layer, only "read" and
// "update" (see docs/API-specification.md: GET/PUT only, no POST).
//
// `investmentGoal` is the user's monthly investment target amount: how much
// they intend to invest each planning period, not a lifetime or one-off goal.
// Zero is a valid, meaningful value for both monthlyIncome and investmentGoal
// — it represents "not configured yet", not an error.
export class FinancialProfile {
  private _monthlyIncome: number;
  private _investmentGoal: number;
  private _currency: string;
  private _timezone: string;
  private _updatedAt: Date;

  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _createdAt: Date,
    monthlyIncome: number,
    investmentGoal: number,
    currency: string,
    timezone: string,
    updatedAt: Date,
  ) {
    this._monthlyIncome = monthlyIncome;
    this._investmentGoal = investmentGoal;
    this._currency = currency;
    this._timezone = timezone;
    this._updatedAt = updatedAt;
  }

  static fromPersistence(props: RegisterFinancialProfileProps): FinancialProfile {
    return new FinancialProfile(
      props.id,
      props.userId,
      props.createdAt,
      props.monthlyIncome,
      props.investmentGoal,
      props.currency,
      props.timezone,
      props.updatedAt,
    );
  }

  updateMonthlyIncome(monthlyIncome: number): void {
    FinancialProfile.assertNonNegativeAmount(monthlyIncome, 'monthlyIncome');
    this._monthlyIncome = monthlyIncome;
    this.touch();
  }

  updateInvestmentGoal(investmentGoal: number): void {
    FinancialProfile.assertNonNegativeAmount(investmentGoal, 'investmentGoal');
    this._investmentGoal = investmentGoal;
    this.touch();
  }

  updateCurrency(currency: string): void {
    FinancialProfile.assertValidString(currency, 'currency', MAX_CURRENCY_LENGTH, 'INVALID_CURRENCY');
    this._currency = currency;
    this.touch();
  }

  updateTimezone(timezone: string): void {
    FinancialProfile.assertValidString(timezone, 'timezone', MAX_TIMEZONE_LENGTH, 'INVALID_TIMEZONE');
    this._timezone = timezone;
    this.touch();
  }

  private touch(): void {
    this._updatedAt = new Date();
  }

  private static assertNonNegativeAmount(value: number, field: string): void {
    if (!Number.isInteger(value) || value < 0) {
      throw new DomainException({
        code: 'INVALID_AMOUNT',
        message: `${field} must be an integer greater than or equal to zero.`,
        field,
      });
    }
  }

  private static assertValidString(value: string, field: string, maxLength: number, code: string): void {
    if (!value || !value.trim() || value.length > maxLength) {
      throw new DomainException({
        code,
        message: `${field} must be a non-empty string of at most ${maxLength} characters.`,
        field,
      });
    }
  }

  get id(): string {
    return this._id;
  }

  get userId(): string {
    return this._userId;
  }

  get monthlyIncome(): number {
    return this._monthlyIncome;
  }

  get investmentGoal(): number {
    return this._investmentGoal;
  }

  get currency(): string {
    return this._currency;
  }

  get timezone(): string {
    return this._timezone;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }
}
