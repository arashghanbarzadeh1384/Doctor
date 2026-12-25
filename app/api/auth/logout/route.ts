import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { env } from "@/lib/env";
import { User } from "@/models/User";
import { verifySession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  await connectToDatabase();
  const token = req.cookies.get("session_token")?.value;
  if (token) {
    try {
      const payload = verifySession(token);
      await User.updateOne({ _id: payload.userId }, { $inc: { sessionVersion: 1 } });
    } catch {
      // Keep logout idempotent if token is missing or malformed.
    }
  }

  const response = NextResponse.json({ ok: true });
  const cookieDomain = (() => {
    try {
      return new URL(req.nextUrl.origin).hostname;
    } catch {
      return undefined;
    }
  })();

  response.cookies.set({
    name: "session_token",
    value: "",
    httpOnly: false,
    sameSite: "strict",
    path: "/",
    secure: env.SESSION_COOKIE_SECURE,
    ...(cookieDomain ? { domain: cookieDomain } : {}),
    maxAge: 0
  });
  response.cookies.set({
    name: "csrf_token",
    value: "",
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    secure: env.SESSION_COOKIE_SECURE,
    ...(cookieDomain ? { domain: cookieDomain } : {}),
    maxAge: 0
  });

  return response;
}
