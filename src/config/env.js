const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_NAME: z.string().default('Pearl Beauty Hub API'),

  DATABASE_URL: z.string().min(1),

  JWT_SECRET: z.string().min(24),
  JWT_EXPIRES_IN: z.string().default('7d'),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(8),
  ADMIN_JWT_AUDIENCE: z.string().default('pearl-beauty-hub-admin'),
  ADMIN_JWT_ISSUER: z.string().default('pearl-beauty-hub-api'),

  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  BUSINESS_NAME: z.string().default('Pearl Beauty Hub'),
  BUSINESS_PHONE: z.string().default(''),
  BUSINESS_EMAIL: z.string().email().optional().or(z.literal('')),
  BUSINESS_ADDRESS: z.string().default(''),
  BUSINESS_TIMEZONE: z.string().default('Asia/Kolkata'),

  WHATSAPP_PROVIDER: z.enum(['none', 'twilio', 'meta']).default('none'),
  OWNER_WHATSAPP_NUMBER: z.string().default(''),

  TWILIO_ACCOUNT_SID: z.string().optional().default(''),
  TWILIO_AUTH_TOKEN: z.string().optional().default(''),
  TWILIO_WHATSAPP_FROM: z.string().optional().default(''),

  META_WHATSAPP_TOKEN: z.string().optional().default(''),
  META_WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(''),

  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.coerce.boolean().default(false),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().email().or(z.literal('')),
  SMTP_FROM_NAME: z.string().default('Pearl Beauty Hub'),

  ENABLE_REMINDERS: z.coerce.boolean().default(true),
  REMINDER_HOURS_BEFORE: z.coerce.number().int().positive().default(24),
  REMINDER_CRON: z.string().default('*/15 * * * *'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

module.exports = {
  env: parsed.data,
};
