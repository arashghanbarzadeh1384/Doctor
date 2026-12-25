import mongoose from "mongoose";
import { env } from "@/lib/env";

let cached: { conn?: typeof mongoose; promise?: Promise<typeof mongoose> } = {};

mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true);

export async function connectToDatabase() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose.connect(env.MONGODB_URI, {
      dbName: "clinic_saas",
      autoCreate: true
    });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

export async function disconnectFromDatabase() {
  cached = {};
  await mongoose.disconnect();
}

export function tenantFilter<T>(tenantId: string | null | undefined, query?: Record<string, unknown>) {
  if (!tenantId) throw new Error("TENANT_CONTEXT_MISSING");
  return {
    ...query,
    tenantId
  } as T;
}

export { mongoose };
