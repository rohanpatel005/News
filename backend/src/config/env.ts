import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

// Load root .env first if present, then backend/.env
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const booleanFlag = z
  .string()
  .optional()
  .transform((val) => val === 'true' || val === '1');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .default('postgresql://postgres:postgres@localhost:5432/tech_news_platform?schema=public'),

  API_AUTH_TOKEN: z.string().default('dev-local-api-token-change-in-production'),
  N8N_WEBHOOK_SECRET: z.string().default('dev-n8n-webhook-secret-change-in-production'),
  CRON_SECRET: z.string().optional(),
  ENCRYPTION_KEY: z.string().optional(),
  ALLOW_DEV_OPEN_AUTH: booleanFlag,

  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-4-hydrogen'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(5000).max(180000).default(45000),

  GMAIL_USER: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REFRESH_TOKEN: z.string().optional(),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: booleanFlag,
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('AI Tech News Briefing <noreply@example.com>'),

  ENABLE_APP_SCHEDULER: z
    .string()
    .optional()
    .transform((val) => {
      if (process.env.VERCEL === '1') return false;
      return val !== 'false' && val !== '0';
    }),
  DEFAULT_TIMEZONE: z.string().default('Asia/Kolkata'),
  DEFAULT_RECIPIENT_EMAIL: z.string().email().default('engineer@example.com'),

  N8N_API_URL: z.string().optional(),
  N8N_API_KEY: z.string().optional(),
  N8N_DAILY_WEBHOOK_URL: z.string().optional(),
  N8N_WEEKLY_WEBHOOK_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export function getIntegrationStatus() {
  const geminiConfigured = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'your-gemini-api-key');
  const gmailOAuthConfigured = Boolean(
    env.GMAIL_USER &&
      env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_SECRET &&
      env.GOOGLE_REFRESH_TOKEN
  );
  const smtpConfigured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  const n8nConfigured = Boolean(env.N8N_API_URL || env.N8N_DAILY_WEBHOOK_URL || env.N8N_WEEKLY_WEBHOOK_URL);

  return {
    geminiConfigured,
    gmailOAuthConfigured,
    smtpConfigured,
    emailConfigured: gmailOAuthConfigured || smtpConfigured,
    n8nConfigured,
    schedulerEnabled: env.ENABLE_APP_SCHEDULER,
  };
}
