import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission, requireTenantContext } from "@/lib/api";
import { onboardingUpdateSchema } from "@/lib/validation";
import { Tenant } from "@/models/Tenant";
import { toObjectId } from "@/lib/tenant-query";
import { logAuditEvent } from "@/lib/audit";
import { enforceTenantFeature } from "@/lib/plan-limits";
import { User } from "@/models/User";

export async function GET(req: NextRequest) {
  return withPermission(req, "onboarding:manage", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const tenant = await Tenant.findById(toObjectId(tenantId)).select("onboarding settings name slug").lean();
    if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
    return Response.json({ tenant });
  });
}

export async function PATCH(req: NextRequest) {
  return withPermission(req, "onboarding:manage", async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const parsed = onboardingUpdateSchema.safeParse(await req.json());
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    if (parsed.data.step === 7) {
      const tenant = await Tenant.findById(toObjectId(tenantId)).select("onboarding").lean() as any;
      if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
      const onboarding = tenant.onboarding as { profile?: { clinicName?: string; address?: string; phone?: string }; workingHours?: unknown[]; services?: unknown[]; sms?: { gateway?: string }; completedSteps?: number[] } | undefined;
      const hasProfile = Boolean(onboarding?.profile?.clinicName && onboarding.profile.address && onboarding.profile.phone);
      const hasWorkingHours = Boolean(onboarding?.workingHours?.some((item: any) => item.enabled));
      const hasStaff = await User.exists({ tenantId: toObjectId(tenantId), role: "DOCTOR", status: "ACTIVE" });
      const hasServices = Boolean(onboarding?.services?.length);
      const hasSms = Boolean(onboarding?.sms?.gateway);
      const hasPreviousSteps = [1, 2, 3, 4, 5, 6].every((step) => onboarding?.completedSteps?.includes(step));
      if (!hasProfile || !hasWorkingHours || !hasStaff || !hasServices || !hasSms || !hasPreviousSteps) {
        throw new AppError("ONBOARDING_INCOMPLETE", 409);
      }
      const completed = await Tenant.findByIdAndUpdate(toObjectId(tenantId), { $set: { "onboarding.completedAt": new Date(), "onboarding.currentStep": 7 } }, { new: true }).select("onboarding");
      if (!completed) throw new AppError("TENANT_NOT_FOUND", 404);
      await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "ONBOARDING_COMPLETED", target: "Tenant", targetId: tenantId });
      return Response.json({ onboarding: completed.onboarding });
    }
    if (parsed.data.step === 5 && parsed.data.gateway !== "NONE") await enforceTenantFeature(tenantId, "customSmsGateway");
    if (parsed.data.step === 3 && !await User.exists({ tenantId: toObjectId(tenantId), role: "DOCTOR", status: "ACTIVE" })) {
      throw new AppError("ONBOARDING_DOCTOR_REQUIRED", 409);
    }
    const tenantBeforeUpdate = await Tenant.findById(toObjectId(tenantId)).select("onboarding.currentStep onboarding.completedSteps").lean() as any;
    if (!tenantBeforeUpdate) throw new AppError("TENANT_NOT_FOUND", 404);
    const existingSteps = (tenantBeforeUpdate.onboarding as { completedSteps?: number[] } | undefined)?.completedSteps || [];
    const completedSteps = Array.from(new Set([...existingSteps, parsed.data.step])).sort((left, right) => left - right);
    const currentStep = (tenantBeforeUpdate.onboarding as { currentStep?: number } | undefined)?.currentStep || 1;
    const update: Record<string, unknown> = { "onboarding.currentStep": Math.max(currentStep, Math.min(parsed.data.step + 1, 7)), "onboarding.completedSteps": completedSteps };
    if (parsed.data.step === 1) update["onboarding.profile"] = { clinicName: parsed.data.clinicName, address: parsed.data.address, phone: parsed.data.phone };
    if (parsed.data.step === 2) update["onboarding.workingHours"] = parsed.data.workingHours;
    if (parsed.data.step === 4) update["onboarding.services"] = parsed.data.services;
    if (parsed.data.step === 5) update["onboarding.sms"] = { gateway: parsed.data.gateway, sender: parsed.data.sender };
    const tenant = await Tenant.findByIdAndUpdate(toObjectId(tenantId), { $set: update }, { new: true }).select("onboarding");
    if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
    await logAuditEvent({ tenantId, actorUserId: ctx.userId, action: "ONBOARDING_STEP_COMPLETED", target: "Tenant", targetId: tenantId, metadata: { step: parsed.data.step } });
    return Response.json({ onboarding: tenant.onboarding });
  });
}
