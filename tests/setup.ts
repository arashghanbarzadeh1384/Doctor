import { vi } from "vitest";
import type { ConnectOptions } from "mongoose";

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = "clinic-saas-platform-test-secret-0123456789";
}

if (!process.env.MONGODB_URI) {
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/clinic_saas_test";
}

vi.mock("@/lib/db", () => ({
  connectToDatabase: vi.fn(async (_options?: ConnectOptions) => undefined),
  tenantFilter: (tenantId: string | null | undefined, query?: Record<string, unknown>) => {
    if (!tenantId) {
      throw new Error("TENANT_CONTEXT_MISSING");
    }
    return {
      ...query,
      tenantId
    };
  }
}));
