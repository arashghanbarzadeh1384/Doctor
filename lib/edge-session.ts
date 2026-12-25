import { env } from "@/lib/env";

export type EdgeAuthPayload = {
  userId: string;
  tenantId: string | null;
  role: string;
  permissions: string[];
  tokenVersion: number;
};

function decodeBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("INVALID_JWT_ENCODING");
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonSegment(value: string) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))) as Record<string, unknown>;
}

export async function verifyEdgeSession(token: string): Promise<EdgeAuthPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const header = decodeJsonSegment(parts[0]);
    const payload = decodeJsonSegment(parts[1]);
    if (header.alg !== "HS256" || payload.iss !== "clinic-saas-platform") return null;
    if (typeof payload.exp !== "number" || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    if (typeof payload.nbf === "number" && payload.nbf > Math.floor(Date.now() / 1000)) return null;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(env.JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    if (!valid) return null;

    if (
      typeof payload.userId !== "string" ||
      payload.userId.length === 0 ||
      !(payload.tenantId === null || (typeof payload.tenantId === "string" && payload.tenantId.length > 0)) ||
      typeof payload.role !== "string" ||
      typeof payload.tokenVersion !== "number" ||
      !Array.isArray(payload.permissions)
    ) {
      return null;
    }

    return payload as EdgeAuthPayload;
  } catch {
    return null;
  }
}
