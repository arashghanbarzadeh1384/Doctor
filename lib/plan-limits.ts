import { AppError } from "@/lib/errors";
import { toObjectId } from "@/lib/tenant-query";
import { Tenant } from "@/models/Tenant";
import mongoose, { type ClientSession } from "mongoose";

export type TenantPlan = "BASIC" | "PRO" | "PREMIUM" | "CLINIC";
export type PlanQuota = "patients" | "users" | "storageBytes" | "smsMonthly";
export type PlanFeature = "customSmsGateway" | "patientImport" | "advancedFinance";

export const PLAN_LIMITS: Record<TenantPlan, { quotas: Record<PlanQuota, number>; features: Record<PlanFeature, boolean> }> = {
  BASIC: { quotas: { patients: 250, users: 3, storageBytes: 1_073_741_824, smsMonthly: 100 }, features: { customSmsGateway: false, patientImport: false, advancedFinance: false } },
  PRO: { quotas: { patients: 2_000, users: 10, storageBytes: 10_737_418_240, smsMonthly: 2_000 }, features: { customSmsGateway: true, patientImport: true, advancedFinance: false } },
  PREMIUM: { quotas: { patients: 10_000, users: 30, storageBytes: 107_374_182_400, smsMonthly: 10_000 }, features: { customSmsGateway: true, patientImport: true, advancedFinance: true } },
  CLINIC: { quotas: { patients: 100_000, users: 100, storageBytes: 1_099_511_627_776, smsMonthly: 100_000 }, features: { customSmsGateway: true, patientImport: true, advancedFinance: true } }
};

function errorSuffix(quota: PlanQuota) {
  return quota === "storageBytes" ? "STORAGE" : quota === "smsMonthly" ? "SMS" : quota.toUpperCase();
}

export function limitFor(plan: TenantPlan, quota: PlanQuota) {
  return PLAN_LIMITS[plan].quotas[quota];
}

export function assertQuota(plan: TenantPlan, quota: PlanQuota, current: number, increment = 1) {
  const limit = limitFor(plan, quota);
  if (!Number.isFinite(current) || current < 0 || current + increment > limit) {
    throw new AppError(`PLAN_${errorSuffix(quota)}_LIMIT_REACHED`, 403);
  }
  return { plan, quota, limit, current, remaining: limit - current };
}

export async function tenantPlan(tenantId: string): Promise<TenantPlan> {
  const tenant = await Tenant.findById(toObjectId(tenantId)).select("plan status").lean<{ plan: TenantPlan; status: "ACTIVE" | "SUSPENDED" } | null>();
  if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
  if (tenant.status !== "ACTIVE") throw new AppError("TENANT_SUSPENDED", 403);
  return tenant.plan;
}

export async function enforceTenantQuota(tenantId: string, quota: PlanQuota, current: () => Promise<number>, increment = 1) {
  const [plan, used] = await Promise.all([tenantPlan(tenantId), current()]);
  return assertQuota(plan, quota, used, increment);
}

export async function withTenantQuotaTransaction<T>(
  tenantId: string,
  quota: PlanQuota,
  increment: number,
  current: (session: ClientSession) => Promise<number>,
  operation: (session: ClientSession) => Promise<T>,
  skipQuota?: (session: ClientSession) => Promise<boolean>
): Promise<T> {
  if (!Number.isSafeInteger(increment) || increment < 0) throw new AppError("INVALID_QUOTA_INCREMENT", 400);
  const objectId = toObjectId(tenantId);
  const session = await mongoose.startSession();
  let result: T | undefined;
  try {
    await session.withTransaction(async () => {
      const tenant = await Tenant.findById(objectId).session(session).select("plan status").lean<{ plan: TenantPlan; status: "ACTIVE" | "SUSPENDED" } | null>();
      if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
      if (tenant.status !== "ACTIVE") throw new AppError("TENANT_SUSPENDED", 403);
      if (!(await skipQuota?.(session))) assertQuota(tenant.plan, quota, await current(session), increment);

      const lock = await Tenant.updateOne(
        { _id: objectId, plan: tenant.plan, status: "ACTIVE" },
        { $inc: { quotaRevision: 1 } },
        { session }
      );
      if (lock.matchedCount !== 1) throw new AppError("TENANT_QUOTA_STATE_CHANGED", 409);
      result = await operation(session);
    });
    if (result === undefined) throw new AppError("QUOTA_TRANSACTION_FAILED", 500);
    return result;
  } finally {
    await session.endSession();
  }
}

export async function enforceTenantFeature(tenantId: string, feature: PlanFeature) {
  const plan = await tenantPlan(tenantId);
  if (!PLAN_LIMITS[plan].features[feature]) throw new AppError("PLAN_FEATURE_UNAVAILABLE", 403);
  return plan;
}
