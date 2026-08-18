import { DomainException } from './domain-exception';

// Money is always an integer amount in the smallest currency unit
// (see docs/Database-design.md "Currency Storage"). Currency itself lives on
// FinancialProfile, not on individual amounts, per the approved Phase 1 decision.
export class Money {
  private constructor(private readonly minorUnits: number) {}

  static create(minorUnits: number): Money {
    if (!Number.isInteger(minorUnits) || minorUnits <= 0) {
      throw new DomainException({
        code: 'INVALID_AMOUNT',
        message: 'Amount must be a positive integer representing the smallest currency unit.',
        field: 'amount',
      });
    }
    return new Money(minorUnits);
  }

  get value(): number {
    return this.minorUnits;
  }

  equals(other: Money): boolean {
    return this.minorUnits === other.minorUnits;
  }
}
