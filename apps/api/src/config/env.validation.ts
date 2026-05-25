import { plainToInstance } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export class EnvVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  // Postgres
  @IsString()
  POSTGRES_HOST!: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  POSTGRES_PORT = 5432;

  @IsString()
  POSTGRES_USER!: string;

  @IsString()
  POSTGRES_PASSWORD!: string;

  @IsString()
  POSTGRES_DB!: string;

  @IsBoolean()
  @IsOptional()
  DB_LOGGING = false;

  // Redis
  @IsString()
  REDIS_HOST!: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  REDIS_PORT = 6379;

  @IsString()
  @IsOptional()
  REDIS_PASSWORD?: string;

  // JWT
  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET!: string;

  @IsString()
  JWT_ACCESS_TTL = '15m';

  @IsString()
  JWT_REFRESH_TTL = '7d';

  // CORS
  @IsString()
  CORS_ORIGINS = 'http://localhost:4200';

  // Throttler
  @IsInt()
  @Min(1)
  THROTTLE_TTL_MS = 60_000;

  @IsInt()
  @Min(1)
  THROTTLE_LIMIT = 100;

  // Logging
  @IsString()
  LOG_LEVEL = 'info';

  // Swagger
  @IsBoolean()
  @IsOptional()
  SWAGGER_ENABLED = true;

  // Bcrypt
  @IsInt()
  @Min(4)
  @Max(15)
  BCRYPT_ROUNDS = 10;
}

function coerce(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...raw };
  for (const key of Object.keys(out)) {
    const v = out[key];
    if (typeof v !== 'string') continue;
    if (v === 'true') out[key] = true;
    else if (v === 'false') out[key] = false;
    else if (/^-?\d+$/.test(v)) out[key] = Number.parseInt(v, 10);
  }
  return out;
}

export function validateEnv(config: Record<string, unknown>): EnvVariables {
  const coerced = coerce(config);
  const validated = plainToInstance(EnvVariables, coerced, {
    enableImplicitConversion: false,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const messages = errors
      .map((e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${messages}`);
  }
  return validated;
}
