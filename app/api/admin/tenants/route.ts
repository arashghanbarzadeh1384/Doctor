import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { AppError } from "@/lib/errors";
import { Tenant } from "@/models/Tenant";
import { User } from "@/models/User";
import { withSuperAdmin } from "@/lib/api-admin";
import {
  adminTenantDeleteSchema,
  adminTenantQuerySchema,
  adminTenantRestoreSchema,
  tenantSchema,
} from "@/lib/validation";
import { logAuditEvent } from "@/lib/audit";
import { toObjectId } from "@/lib/tenant-query";

export async function GET(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const parsed = adminTenantQuerySchema.safeParse({
      status: req.nextUrl.searchParams.get("status") || undefined,
      page: req.nextUrl.searchParams.get("page") || 1,
      limit: req.nextUrl.searchParams.get("limit") || 50,
    });
    const query = parsed.success ? parsed.data : { page: 1, limit: 50 };
    const filter =
      query.status === "DELETED"
        ? { deletedAt: { $ne: null } }
        : {
            deletedAt: null,
            ...(query.status ? { status: query.status } : {}),
          };

    const [tenants, total] = await Promise.all([
      Tenant.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      Tenant.countDocuments(filter),
    ]);

    return Response.json({ tenants, page: query.page, limit: query.limit, total });
  });
}

export async function POST(req: NextRequest) {
  return withSuperAdmin(req, async (ctx) => {
    const parsed = tenantSchema.safeParse(await req.json());
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);

    const existing = await Tenant.findOne({ slug: parsed.data.slug.toLowerCase() }).lean();
    if (existing) throw new AppError("TENANT_EXISTS", 409);

    const tenant = await Tenant.create({
      name: parsed.data.name,
      slug: parsed.data.slug.toLowerCase(),
      domain: parsed.data.domain || undefined,
      plan: parsed.data.plan,
      status: parsed.data.status,
    });

    await logAuditEvent({
      tenantId: tenant._id.toString(),
      actorUserId: ctx.userId,
      action: "TENANT_CREATED",
      target: "Tenant",
      targetId: tenant._id.toString(),
    });

    return Response.json({ tenant });
  });
}

export async function PATCH(req: NextRequest) {
  return withSuperAdmin(req, async (ctx) => {
    const body = await req.json();

    if (body?.action === "restore") {
      const parsed = adminTenantRestoreSchema.safeParse(body);
      if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);

      const session = await mongoose.startSession();
      let restored: Awaited<ReturnType<typeof Tenant.findById>> = null;
      try {
        await session.withTransaction(async () => {
          const tenant = await Tenant.findById(toObjectId(parsed.data.id)).session(session);
          if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
          if (!tenant.deletedAt) throw new AppError("TENANT_NOT_DELETED", 409);

          tenant.status = "ACTIVE";
          tenant.deletedAt = null;
          tenant.deletedBy = null;
          restored = await tenant.save({ session });
          await User.updateMany(
            { tenantId: tenant._id },
            { $inc: { sessionVersion: 1 } },
            { session },
          );
          await logAuditEvent(
            {
              tenantId: String(tenant._id),
              actorUserId: ctx.userId,
              action: "TENANT_RESTORED",
              target: "Tenant",
              targetId: String(tenant._id),
              metadata: { slug: tenant.slug },
            },
            session,
          );
        });
      } finally {
        await session.endSession();
      }
      return Response.json({ tenant: restored });
    }

    if (typeof body?.id !== "string" || !body.id) {
      throw new AppError("INVALID_PAYLOAD", 400);
    }
    const tenantId = toObjectId(body.id);
    const update = tenantSchema.partial().safeParse(body);
    if (!update.success) throw new AppError("INVALID_PAYLOAD", 400);

    const session = await mongoose.startSession();
    let updated: Awaited<ReturnType<typeof Tenant.findById>> = null;
    try {
      await session.withTransaction(async () => {
        const tenant = await Tenant.findOne({ _id: tenantId, deletedAt: null }).session(session);
        if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);

        const statusChanged = Boolean(update.data.status && update.data.status !== tenant.status);
        tenant.set(update.data);
        updated = await tenant.save({ session });

        if (statusChanged) {
          await User.updateMany(
            { tenantId: tenant._id },
            { $inc: { sessionVersion: 1 } },
            { session },
          );
        }

        await logAuditEvent(
          {
            tenantId: String(tenant._id),
            actorUserId: ctx.userId,
            action: statusChanged ? "TENANT_STATUS_UPDATED" : "TENANT_UPDATED",
            target: "Tenant",
            targetId: String(tenant._id),
            metadata: { changes: update.data },
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return Response.json({ tenant: updated });
  });
}

export async function DELETE(req: NextRequest) {
  return withSuperAdmin(req, async (ctx) => {
    const parsed = adminTenantDeleteSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const tenant = await Tenant.findById(toObjectId(parsed.data.id)).session(session);
        if (!tenant) throw new AppError("TENANT_NOT_FOUND", 404);
        if (tenant.deletedAt) throw new AppError("TENANT_ALREADY_DELETED", 409);
        if (tenant.slug.toLowerCase() !== parsed.data.confirmationSlug.toLowerCase()) {
          throw new AppError("CONFIRMATION_MISMATCH", 400);
        }

        tenant.status = "SUSPENDED";
        tenant.deletedAt = new Date();
        tenant.deletedBy = toObjectId(ctx.userId);
        await tenant.save({ session });
        await User.updateMany(
          { tenantId: tenant._id },
          { $inc: { sessionVersion: 1 } },
          { session },
        );
        await logAuditEvent(
          {
            tenantId: String(tenant._id),
            actorUserId: ctx.userId,
            action: "TENANT_SOFT_DELETED",
            target: "Tenant",
            targetId: String(tenant._id),
            metadata: { slug: tenant.slug },
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return Response.json({ ok: true });
  });
}
