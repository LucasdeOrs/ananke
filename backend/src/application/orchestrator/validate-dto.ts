import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../domain/shared/domain-exception';

// Reuses the exact same class-validator DTOs the HTTP layer uses, so a tool
// call from the AI is held to the same validation as a real API request —
// the orchestrator never trusts AI-supplied parameters blindly.
export async function validateDto<T extends object>(
  cls: new () => T,
  plain: unknown,
): Promise<T> {
  const instance = plainToInstance(cls, plain ?? {});
  const errors = await validate(instance as object, { whitelist: true });

  if (errors.length > 0) {
    const message = errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .join('; ');
    throw new DomainException({
      code: 'INVALID_CAPABILITY_PARAMETERS',
      message: message || 'Invalid parameters for this action.',
    });
  }

  return instance;
}
