import { plainToInstance } from 'class-transformer';
import { IsIn, IsNotEmpty, IsNumberString, IsOptional, IsUUID, validateSync } from 'class-validator';

class EnvironmentVariables {
  @IsOptional()
  @IsNumberString()
  PORT?: string;

  @IsNotEmpty()
  DATABASE_URL!: string;

  @IsUUID()
  SINGLE_USER_ID!: string;

  @IsNotEmpty()
  SINGLE_USER_NAME!: string;

  @IsOptional()
  ANTHROPIC_API_KEY?: string;

  @IsOptional()
  ANTHROPIC_MODEL?: string;

  @IsOptional()
  @IsNumberString()
  ANTHROPIC_MAX_TOKENS?: string;

  @IsOptional()
  @IsNumberString()
  ANTHROPIC_TIMEOUT_MS?: string;

  @IsOptional()
  @IsNotEmpty()
  FRONTEND_URL?: string;

  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration: ${errors.toString()}`);
  }

  return validatedConfig;
}
