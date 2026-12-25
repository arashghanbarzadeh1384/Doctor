import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { createCsrfToken } from "@/lib/security";
import { User } from "@/models/User";
import { hashPassword, signSession, verifyPassword } from "@/lib/auth";
import { superAdminLoginSchema } from "@/lib/validation";
import { consumeRateLimit } from "@/lib/rate-limit";
import { resolveClientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { rolePermissions } from "@/lib/tenant";

const invalidCredentials = () =>
  NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });

export async function POST(req: NextRequest) {
  const parsed = superAdminLoginSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) return invalidCredentials();

  let rateLimit;
  try {
    rateLimit = await consumeRateLimit(
      `super-admin-login:${resolveClientIp(req.headers)}:${parsed.data.email}`,
      300,
      8,
    );
  } catch {
    return NextResponse.json(
      { error: "RATE_LIMIT_BACKEND_UNAVAILABLE" },
      { status: 503 },
    );
  }
  if (!rateLimit.allowed)
    return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });

  await connectToDatabase();
  const user = await User.findOne({
    email: parsed.data.email,
    role: "SUPER_ADMIN",
    status: "ACTIVE",
  })
    .select("+passwordHash")
    .lean<{
      _id: string;
      tenantId: null;
      role: "SUPER_ADMIN";
      permissions: string[];
      sessionVersion: number;
      passwordHash: string;
    } | null>();

  if (!user) {
    await hashPassword(parsed.data.password);
    return invalidCredentials();
  }
  if (!(await verifyPassword(parsed.data.password, user.passwordHash)))
    return invalidCredentials();

  const token = signSession({
    userId: String(user._id),
    tenantId: null,
    role: "SUPER_ADMIN",
    tokenVersion: user.sessionVersion,
    permissions: user.permissions?.length
      ? user.permissions
      : rolePermissions.SUPER_ADMIN,
  });
  const csrf = createCsrfToken();
  const response = NextResponse.json({
    ok: true,
    role: "SUPER_ADMIN",
    csrfToken: csrf,
  });
  response.cookies.set({
    name: "session_token",
    value: token,
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    secure: env.SESSION_COOKIE_SECURE,
    maxAge: 60 * 60 * 24 * env.SESSION_TTL_DAYS,
  });
  response.cookies.set({
    name: "csrf_token",
    value: csrf,
    httpOnly: false,
    sameSite: "strict",
    path: "/",
    secure: env.SESSION_COOKIE_SECURE,
    maxAge: 60 * 60 * 24 * env.SESSION_TTL_DAYS,
  });
  return response;
}
