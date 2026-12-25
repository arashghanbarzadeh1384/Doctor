import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { createCsrfToken } from "@/lib/security";
import { Tenant } from "@/models/Tenant";
import { User } from "@/models/User";
import { signSession, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { logAuditEvent } from "@/lib/audit";
import { env } from "@/lib/env";
import { consumeRateLimit } from "@/lib/rate-limit";
import { resolveClientIp } from "@/lib/client-ip";

export async function POST(req: NextRequest) {
  await connectToDatabase();
  const body = Object.fromEntries((await req.formData()).entries()) as Record<string, string>;
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
  }

  const tenantSlug = parsed.data.tenantSlug.toLowerCase();
  const tenant = await Tenant.findOne({
    slug: tenantSlug
  });
  if (!tenant || tenant.status !== "ACTIVE") {
    return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
  }

  const tenantId = String(tenant._id);
  const rateLimit = await consumeRateLimit(`login:${tenantId}:${parsed.data.email.toLowerCase()}`, 300, 8);
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });
  }

  const user = await User.findOne({
    tenantId: tenant._id,
    email: parsed.data.email.toLowerCase()
  });
  if (!user) {
    await logAuditEvent({
      tenantId: String(tenant._id),
      actorType: "ANONYMOUS",
      action: "AUTH_FAILED",
      ip: resolveClientIp(req.headers),
      userAgent: req.headers.get("user-agent") || ""
    });
    return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
  }

  const isValidPassword = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!isValidPassword) {
    await logAuditEvent({
      tenantId: String(tenant._id),
      actorUserId: String(user._id),
      action: "AUTH_FAILED",
      ip: resolveClientIp(req.headers),
      userAgent: req.headers.get("user-agent") || ""
    });
    return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
  }

  if (!["DOCTOR", "CLINIC_OWNER", "RECEPTIONIST"].includes(user.role)) {
    await logAuditEvent({
      tenantId: String(tenant._id),
      actorUserId: String(user._id),
      action: "AUTH_DISABLED_ROLE",
      ip: resolveClientIp(req.headers),
      userAgent: req.headers.get("user-agent") || ""
    });
    return NextResponse.json({ error: "WORKSPACE_ROLE_DISABLED" }, { status: 403 });
  }

  const token = signSession({
    userId: String(user._id),
    tenantId,
    role: user.role,
    tokenVersion: user.sessionVersion,
    permissions: user.permissions
  });

  const csrf = createCsrfToken();
  const response = NextResponse.json({ ok: true, csrfToken: csrf, user: { id: String(user._id), role: user.role } });
  response.cookies.set({
    name: "session_token",
    value: token,
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    secure: env.SESSION_COOKIE_SECURE,
    maxAge: 60 * 60 * 24 * env.SESSION_TTL_DAYS
  });
  response.cookies.set({
    name: "csrf_token",
    value: csrf,
    httpOnly: false,
    sameSite: "strict",
    path: "/",
    secure: env.SESSION_COOKIE_SECURE,
    maxAge: 60 * 60 * 24 * env.SESSION_TTL_DAYS
  });

  await logAuditEvent({
    tenantId: String(tenant._id),
    actorUserId: String(user._id),
    action: "AUTH_SUCCESS",
    ip: resolveClientIp(req.headers),
    userAgent: req.headers.get("user-agent") || ""
  });

  return response;
}
