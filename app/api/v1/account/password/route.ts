import { NextRequest, NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { withAuth } from "@/lib/api";
import { User } from "@/models/User";
import { changeOwnPasswordSchema } from "@/lib/validation";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { env } from "@/lib/env";

export async function PATCH(req: NextRequest) {
  return withAuth(req, async (ctx) => {
    const parsed = changeOwnPasswordSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AppError("INVALID_PAYLOAD", 400);
    const user = await User.findById(ctx.userId).select("+passwordHash");
    if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      throw new AppError("CURRENT_PASSWORD_INVALID", 400);
    }
    const updated = await User.findOneAndUpdate(
      { _id: user._id, passwordHash: user.passwordHash, sessionVersion: user.sessionVersion },
      { $set: { passwordHash: await hashPassword(parsed.data.newPassword) }, $inc: { sessionVersion: 1 } },
      { new: true }
    );
    if (!updated) throw new AppError("PASSWORD_CHANGE_CONFLICT", 409);
    const response = NextResponse.json({ ok: true });
    response.cookies.set({ name: "session_token", value: "", httpOnly: true, sameSite: "strict", path: "/", secure: env.SESSION_COOKIE_SECURE, maxAge: 0 });
    response.cookies.set({ name: "csrf_token", value: "", httpOnly: false, sameSite: "strict", path: "/", secure: env.SESSION_COOKIE_SECURE, maxAge: 0 });
    return response;
  });
}
