import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { AppError } from "@/lib/errors";
import { withSuperAdmin } from "@/lib/api-admin";
import { PurchaseRequest } from "@/models/PurchaseRequest";
import { Tenant } from "@/models/Tenant";
import { User } from "@/models/User";
import { Subscription } from "@/models/Subscription";
import { purchaseProvisionSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/auth";
import { rolePermissions } from "@/lib/tenant";
import { logAuditEvent } from "@/lib/audit";
import { toObjectId } from "@/lib/tenant-query";

export async function GET(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const pageValue = Number(req.nextUrl.searchParams.get("page") || 1);
    const limitValue = Number(req.nextUrl.searchParams.get("limit") || 30);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const limit = Number.isInteger(limitValue) && limitValue > 0 ? Math.min(limitValue, 100) : 30;
    const status = req.nextUrl.searchParams.get("status");
    const filter = ["PENDING", "PROVISIONED", "REJECTED"].includes(status || "") ? { status } : {};
    const [requests, total] = await Promise.all([
      PurchaseRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      PurchaseRequest.countDocuments(filter)
    ]);
    return NextResponse.json({ requests, total, page, limit });
  });
}

export async function PATCH(req: NextRequest) {
  return withSuperAdmin(req, async (ctx) => {
    const parsed = purchaseProvisionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    const input = parsed.data;
    const requestId = toObjectId(input.requestId);

    if (input.action === "reject") {
      const rejected = await PurchaseRequest.findOneAndUpdate(
        { _id: requestId, status: "PENDING" },
        { $set: { status: "REJECTED", adminNote: input.adminNote || "" } },
        { new: true, runValidators: true }
      );
      if (!rejected) throw new AppError("PURCHASE_REQUEST_NOT_PENDING", 409);
      return NextResponse.json({ request: rejected });
    }

    const passwordHash = await hashPassword(input.initialPassword);
    const session = await mongoose.startSession();
    type IssuedCredentials = { panelId: string; email: string; password: string; tenantId: string };
    let issued: IssuedCredentials | null = null;
    try {
      await session.withTransaction(async () => {
        const purchase = await PurchaseRequest.findOne({ _id: requestId, status: "PENDING" }).session(session);
        if (!purchase) throw new AppError("PURCHASE_REQUEST_NOT_PENDING", 409);
        if (await Tenant.exists({ slug: input.panelId.toLowerCase() }).session(session)) {
          throw new AppError("TENANT_EXISTS", 409);
        }

        const [tenant] = await Tenant.create([{
          name: purchase.clinicName,
          slug: input.panelId.toLowerCase(),
          plan: purchase.planId,
          status: "ACTIVE",
          onboarding: {
            profile: {
              clinicName: purchase.clinicName,
              address: [purchase.address, purchase.city].filter(Boolean).join("، "),
              phone: purchase.phone
            }
          }
        }], { session });
        const [user] = await User.create([{
          tenantId: tenant._id,
          name: purchase.applicantName,
          email: purchase.email,
          phone: purchase.phone,
          passwordHash,
          role: "DOCTOR",
          workspaceOwner: true,
          permissions: rolePermissions.CLINIC_OWNER,
          status: "ACTIVE",
          sessionVersion: 0
        }], { session });
        await Tenant.updateOne({ _id: tenant._id }, { $set: { ownerId: user._id } }, { session });

        const periodStart = new Date();
        const periodEnd = new Date(periodStart);
        if (purchase.billingCycle === "YEARLY") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
        else periodEnd.setMonth(periodEnd.getMonth() + 1);
        await Subscription.create([{
          tenantId: tenant._id,
          planId: purchase.planId,
          amount: input.amount,
          billingCycle: purchase.billingCycle,
          status: "ACTIVE",
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd
        }], { session });

        purchase.status = "PROVISIONED";
        purchase.tenantId = tenant._id;
        purchase.provisionedBy = toObjectId(ctx.userId);
        purchase.provisionedAt = new Date();
        purchase.adminNote = input.adminNote || "";
        await purchase.save({ session });
        issued = { panelId: tenant.slug, email: user.email, password: input.initialPassword, tenantId: String(tenant._id) };
        await logAuditEvent({
          tenantId: String(tenant._id),
          actorUserId: ctx.userId,
          action: "PURCHASE_REQUEST_PROVISIONED",
          target: "PurchaseRequest",
          targetId: input.requestId,
          metadata: { panelId: tenant.slug }
        }, session);
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        throw new AppError("TENANT_EXISTS", 409);
      }
      throw error;
    } finally {
      await session.endSession();
    }

    const credentials = issued as IssuedCredentials | null;
    if (!credentials) throw new AppError("PROVISIONING_FAILED", 500);

    return NextResponse.json(
      { ok: true, credentials: { panelId: credentials.panelId, email: credentials.email, initialPassword: credentials.password } },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  });
}
