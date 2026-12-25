import { Types } from "mongoose";
import { AppError } from "@/lib/errors";

export function toObjectId(value: string) {
  if (!Types.ObjectId.isValid(value)) {
    throw new AppError("INVALID_ID", 400);
  }
  return new Types.ObjectId(value);
}

export function enforceTenantQuery<T extends Record<string, unknown>>(tenantId: string, query: T = {} as T) {
  if (!tenantId) {
    throw new AppError("TENANT_CONTEXT_MISSING", 400);
  }
  return {
    ...query,
    tenantId: new Types.ObjectId(tenantId)
  } as T;
}
