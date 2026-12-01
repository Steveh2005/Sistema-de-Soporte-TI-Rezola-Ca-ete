import { z } from 'zod';

const booleanText = z.enum(['true', 'false']).transform((value) => value === 'true');

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_NAME: z.string().trim().min(1).default('REZOLA_SOPORTE_TI'),
    SQL_SERVER: z.string().trim().min(1).optional(),
    SQL_PORT: z.coerce.number().int().min(1).max(65535).default(1433),
    SQL_DATABASE: z.string().trim().min(1).optional(),
    SQL_USER: z.string().trim().min(1).optional(),
    SQL_PASSWORD: z.string().min(1).optional(),
    SQL_ENCRYPT: booleanText.default(true),
    SQL_TRUST_SERVER_CERTIFICATE: booleanText.default(false),
    DATABASE_SKIP_INITIALIZATION: booleanText.default(false),
    TEMP_PASSWORD_EXPIRATION_HOURS: z.coerce.number().int().positive().default(24),
    FICHAS_PEDIDO_MAX_FILE_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(10 * 1024 * 1024),
    FICHAS_PEDIDO_STORAGE_PATH: z.string().trim().min(1).default('.data/fichas-pedido'),
    GEMINI_API_KEY: z.string().trim().min(1).optional(),
    GEMINI_MODEL: z.string().trim().min(1).optional(),
  })
  .superRefine((value, context) => {
    if ((value.SQL_USER === undefined) !== (value.SQL_PASSWORD === undefined)) {
      context.addIssue({
        code: 'custom',
        path: ['SQL_USER'],
        message: 'SQL_USER y SQL_PASSWORD deben definirse juntos.',
      });
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(source: Record<string, unknown>): Environment {
  const selected = {
    NODE_ENV: source.NODE_ENV,
    PORT: source.PORT,
    APP_NAME: source.APP_NAME,
    SQL_SERVER: source.SQL_SERVER,
    SQL_PORT: source.SQL_PORT,
    SQL_DATABASE: source.SQL_DATABASE,
    SQL_USER: source.SQL_USER,
    SQL_PASSWORD: source.SQL_PASSWORD,
    SQL_ENCRYPT: source.SQL_ENCRYPT,
    SQL_TRUST_SERVER_CERTIFICATE: source.SQL_TRUST_SERVER_CERTIFICATE,
    DATABASE_SKIP_INITIALIZATION: source.DATABASE_SKIP_INITIALIZATION,
    TEMP_PASSWORD_EXPIRATION_HOURS: source.TEMP_PASSWORD_EXPIRATION_HOURS,
    FICHAS_PEDIDO_MAX_FILE_BYTES: source.FICHAS_PEDIDO_MAX_FILE_BYTES,
    FICHAS_PEDIDO_STORAGE_PATH: source.FICHAS_PEDIDO_STORAGE_PATH,
    GEMINI_API_KEY: source.GEMINI_API_KEY,
    GEMINI_MODEL: source.GEMINI_MODEL,
  };

  return environmentSchema.parse(selected);
}
