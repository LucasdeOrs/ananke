// Structural shape only — matches docs/Service-contracts.md "Standard Error Object".
// Domain entities and application services throw this to signal business rule
// violations; the API layer (ContractErrorFilter) translates it into an HTTP response.

export interface ContractError {
  code: string;
  message: string;
  field?: string;
}

export class DomainException extends Error {
  constructor(public readonly error: ContractError) {
    super(error.message);
    this.name = 'DomainException';
  }
}
