import { config as loadEnv } from "dotenv";
import { z } from "zod";

loadEnv();

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_BASE_URL: z.string().url().optional(),
  DATABASE_URL: z.string().url({
    message: "DATABASE_URL must be a valid Postgres connection string",
  }),
  INTOUCHPAY_USERNAME: z.string(),
  INTOUCHPAY_ACCOUNT: z.string(),
  INTOUCHPAY_PARTNER_PASSWORD: z.string(),
  INTOUCHPAY_BASE_URL: z.string().url().optional(),
  INTOUCHPAY_TIMEOUT_MS: z.coerce.number().positive().optional(),
  INTOUCHPAY_MAX_RETRIES: z.coerce.number().int().positive().optional(),
  INTOUCHPAY_RETRY_DELAY_MS: z.coerce.number().int().positive().optional(),
});

const parsedEnv = EnvSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("❌ Invalid environment configuration");
  console.error(parsedEnv.error.flatten().fieldErrors);
  throw new Error(
    "Cannot start server without required IntouchPay credentials"
  );
}

export const env = parsedEnv.data;

export const appConfig = {
  env: env.NODE_ENV,
  port: env.PORT,
  appBaseUrl: env.APP_BASE_URL,
  webhookPath: "/api/v1/webhook/payment-callback",
  databaseUrl: env.DATABASE_URL,
};
