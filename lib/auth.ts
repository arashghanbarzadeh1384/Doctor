import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { env } from "@/lib/env";

export type AuthPayload = {
  userId: string;
  tenantId: string | null;
  role: string;
  permissions: string[];
  tokenVersion: number;
};

const JWT_ISSUER = "clinic-saas-platform";
const PASSWORD_SALT_ROUNDS = 12;

export function signSession(payload: AuthPayload) {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: `${env.SESSION_TTL_DAYS}d`,
    issuer: JWT_ISSUER
  });
}

export function verifySession(token: string): AuthPayload {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: JWT_ISSUER,
    algorithms: ["HS256"]
  }) as AuthPayload;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export function isAuthPayload(value: unknown): value is AuthPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<AuthPayload>;
  return (
    typeof payload.userId === "string" &&
    payload.userId.length > 0 &&
    (payload.tenantId === null || (typeof payload.tenantId === "string" && payload.tenantId.length > 0)) &&
    typeof payload.role === "string" &&
    typeof payload.tokenVersion === "number" &&
    Array.isArray(payload.permissions)
  );
}
