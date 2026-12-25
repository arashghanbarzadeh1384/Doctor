import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.string().default("development"),
  APP_NAME: z.string().default("ClinicSaaS Platform"),
  NEXT_PUBLIC_APP_BASE_URL: z.string().default("http://localhost:3000"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/clinic-saas"),
  JWT_SECRET: z.string().min(32, "JWT secret must be at least 32 chars"),
  REDIS_URL: z.string().default("redis://127.0.0.1:6379"),
  RATE_LIMIT_ALLOW_MEMORY_FALLBACK: z.enum(["true", "false"]).default("false"),
  RATE_LIMIT_REDIS_FALLBACK_MAX: z.string().default("1200"),
  TRUSTED_PROXY_SECRET: z.string().refine((value) => value.length === 0 || value.length >= 32, "Trusted proxy secret must be at least 32 characters." ).default(""),
  SESSION_COOKIE_SECURE: z.string().default("false"),
  WEBHOOK_KAVE_SECRET: z.string().optional().default(""),
  WEBHOOK_FARAZ_SECRET: z.string().optional().default(""),
  KAVE_NEGAR_API_KEY: z.string().optional().default(""),
  KAVE_NEGAR_TEMPLATE_ID: z.string().optional().default(""),
  FARAZSMS_API_KEY: z.string().optional().default(""),
  DEFAULT_TENANT_LOCALE: z.string().default("fa-IR"),
  SESSION_TTL_DAYS: z.string().default("7"),
  OTP_TTL_SECONDS: z.string().default("300"),
  PRIVATE_UPLOAD_DIR: z.string().default(".private-uploads"),
  MAX_MEDICAL_FILE_BYTES: z.coerce.number().int().positive().safe().default(10485760),
});

const fallbackSecret =
  process.env.NODE_ENV === "test"
    ? "clinic-saas-platform-test-secret-0123456789"
    : process.env.NODE_ENV === "production"
      ? process.env.JWT_SECRET
      : process.env.JWT_SECRET || "clinic-saas-platform-dev-secret-0123456789";

if (!fallbackSecret || fallbackSecret.length < 32) {
  throw new Error(
    "JWT_SECRET must be set and be at least 32 characters in production.",
  );
}

export function secureCookiesEnabled(nodeEnv: string | undefined, configured: string) {
  return nodeEnv === "production" || configured === "true";
}

const parsed = schema.parse({
  ...process.env,
  JWT_SECRET: fallbackSecret,
});

if (parsed.NODE_ENV === "production" && parsed.RATE_LIMIT_ALLOW_MEMORY_FALLBACK === "true") {
  throw new Error("RATE_LIMIT_ALLOW_MEMORY_FALLBACK must be false in production.");
}

export const env = {
  ...parsed,
  SESSION_TTL_DAYS: Number(parsed.SESSION_TTL_DAYS),
  OTP_TTL_SECONDS: Number(parsed.OTP_TTL_SECONDS),
  RATE_LIMIT_ALLOW_MEMORY_FALLBACK: parsed.RATE_LIMIT_ALLOW_MEMORY_FALLBACK === "true",
  RATE_LIMIT_REDIS_FALLBACK_MAX: Number(parsed.RATE_LIMIT_REDIS_FALLBACK_MAX),
  SESSION_COOKIE_SECURE: secureCookiesEnabled(process.env.NODE_ENV, parsed.SESSION_COOKIE_SECURE),
  MAX_MEDICAL_FILE_BYTES: Number(parsed.MAX_MEDICAL_FILE_BYTES),
};
