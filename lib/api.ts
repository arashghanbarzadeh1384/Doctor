import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Tenant } from "@/models/Tenant";
import { User } from "@/models/User";
import { isAuthPayload, verifySession, type AuthPayload } from "@/lib/auth";
import { type Permission as PermissionType, type Role, hasPermission as checkPermissionAllowed, resolveTenantByHost } from "@/lib/tenant";
import { AppError, isAppError } from "@/lib/errors";
import { toObjectId } from "@/lib/tenant-query";
import { rolePermissions } from "@/lib/tenant";

type AuthenticatedPermissions = string[];

export type AuthedContext = {
  tenantId: string | null;
  userId: string;
  role: Role;
  permissions: AuthenticatedPermissions;
  patientId: string | null;
};

export type Permission = PermissionType;

function parseTenantHint(value: string | null | undefined): { id?: string; slug?: string } {
  if (!value) return {};
  const trimmed = value.trim();
  if (!trimmed) return {};
  if (Types.ObjectId.isValid(trimmed)) {
    return { id: trimmed };
  }
  return { slug: trimmed.toLowerCase() };
}

async function resolveTenantFromHeaderOrHost(
  req: NextRequest,
  sessionPayload: AuthPayload
): Promise<string | null> {
  const directHeader = req.headers.get("x-tenant-id");
  const host = req.headers.get("host");
  const resolvedByHost = resolveTenantByHost(host);
  const hostSlug = resolvedByHost?.bySubdomain;

  const requested = directHeader || hostSlug;
  const parsed = parseTenantHint(requested);

  let requestedTenantId = parsed.id;

  if (!requestedTenantId && parsed.slug) {
    const tenant =
      (await Tenant.findOne({ slug: parsed.slug }, { _id: 1 })
        .lean<{ _id: Types.ObjectId | string }>()
        .exec()) || null;
    if (!tenant || !tenant._id) {
      throw new AppError("TENANT_NOT_FOUND", 404);
    }
    requestedTenantId = String(tenant._id);
  }

  if (!requestedTenantId) {
    return sessionPayload.tenantId;
  }

  if (requestedTenantId !== sessionPayload.tenantId && sessionPayload.role !== "SUPER_ADMIN") {
    throw new AppError("TENANT_CONTEXT_MISMATCH", 403);
  }

  return requestedTenantId;
}

export function requireTenantContext(ctx: AuthedContext): string {
  if (ctx.role === "SUPER_ADMIN") {
    throw new AppError("TENANT_CONTEXT_MISSING", 403);
  }
  if (!ctx.tenantId) {
    throw new AppError("TENANT_CONTEXT_MISSING", 400);
  }
  return ctx.tenantId;
}

export async function withAuth(
  req: NextRequest,
  handler: (ctx: AuthedContext) => Promise<Response> | Response
) {
  try {
    await connectToDatabase();

    const token = req.cookies.get("session_token")?.value;
    if (!token) {
      return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    }

    const authPayload = verifySession(token);
    if (!isAuthPayload(authPayload)) {
      return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    }

    const user = await User.findById(authPayload.userId)
      .select("tenantId role permissions patientId sessionVersion status +workspaceOwner")
      .lean<{
        tenantId: Types.ObjectId | null;
        role: Role;
        permissions: string[];
        patientId?: Types.ObjectId | null;
        sessionVersion: number;
        status: string;
        workspaceOwner?: boolean;
      } | null>();
    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    }
    if (user.sessionVersion !== authPayload.tokenVersion) {
      return NextResponse.json({ error: "SESSION_INVALIDATED" }, { status: 401 });
    }

    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const tenantIdFromPayload = isSuperAdmin ? null : user.tenantId ? String(user.tenantId) : null;
    let contextTenantId: string | null = tenantIdFromPayload;
    let authTenant: { ownerId?: Types.ObjectId | null; status: string; deletedAt?: Date | null } | null = null;
    if (!isSuperAdmin && tenantIdFromPayload) {
      authTenant = await Tenant.findById(toObjectId(tenantIdFromPayload))
        .select("ownerId status deletedAt")
        .lean<{ ownerId?: Types.ObjectId | null; status: string; deletedAt?: Date | null } | null>();
      if (!authTenant || authTenant.status !== "ACTIVE" || authTenant.deletedAt) {
        return NextResponse.json({ error: "TENANT_SUSPENDED" }, { status: 403 });
      }
      if (user.role === "PATIENT" || user.role === "ACCOUNTANT") {
        return NextResponse.json({ error: "WORKSPACE_ROLE_DISABLED" }, { status: 403 });
      }
      contextTenantId = await resolveTenantFromHeaderOrHost(req, {
        ...authPayload,
        tenantId: tenantIdFromPayload,
        role: user.role,
        permissions: user.permissions || authPayload.permissions,
        tokenVersion: user.sessionVersion
      });
    }

    let contextRole = user.role;
    if (user.role === "DOCTOR" && user.workspaceOwner && tenantIdFromPayload) {
      if (authTenant?.ownerId && String(authTenant.ownerId) === String(authPayload.userId)) {
        contextRole = "CLINIC_OWNER";
      }
    }

    const resolvedPermissions = new Set<Permission>(rolePermissions[contextRole] || []);

    return await handler({
      tenantId: contextTenantId,
      userId: authPayload.userId,
      role: contextRole as Role,
      permissions: Array.from(resolvedPermissions),
      patientId: user.patientId ? String(user.patientId) : null
    });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (process.env.NODE_ENV !== "production") {
      console.error("Unhandled API error", req.method, req.nextUrl.pathname, error);
    }
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export function jsonOk(payload: unknown, init?: ResponseInit) {
  return NextResponse.json(payload, init);
}

export function jsonBadRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function checkPermission(ctx: AuthedContext, permission: Parameters<typeof checkPermissionAllowed>[1]) {
  const hasRolePermission = checkPermissionAllowed(ctx.role, permission);
  if (!hasRolePermission) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  return null;
}

export async function withPermission(
  req: NextRequest,
  permission: Permission,
  handler: (ctx: AuthedContext) => Promise<Response> | Response
) {
  return withAuth(req, async (ctx) => {
    const denied = checkPermission(ctx, permission);
    if (denied) {
      return denied;
    }
    if (!ctx.tenantId && ctx.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "TENANT_CONTEXT_MISSING" }, { status: 400 });
    }
    return handler(ctx);
  });
}

export function withTenantFilter(ctx: AuthedContext, query: Record<string, unknown> = {}) {
  const tenantId = requireTenantContext(ctx);
  return {
    ...query,
    tenantId: toObjectId(tenantId)
  } as Record<string, unknown>;
}

export async function parseId(value: string) {
  return toObjectId(value);
}
