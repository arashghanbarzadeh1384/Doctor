import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { env } from "@/lib/env";

const proxySecretHeader = "x-clinicsaas-proxy-secret";
const proxyClientIpHeader = "x-clinicsaas-client-ip";

type ClientIpOptions = {
  nodeEnv?: string;
  trustedProxySecret?: string;
};

function secretsMatch(expected: string, provided: string | null) {
  if (!provided) return false;
  const expectedBytes = Buffer.from(expected);
  const providedBytes = Buffer.from(provided);
  return expectedBytes.length === providedBytes.length && timingSafeEqual(expectedBytes, providedBytes);
}

export function resolveClientIp(
  headers: Headers,
  options: ClientIpOptions = {}
) {
  const nodeEnv = options.nodeEnv ?? env.NODE_ENV;
  const trustedProxySecret = options.trustedProxySecret ?? env.TRUSTED_PROXY_SECRET;

  if (!trustedProxySecret) {
    return nodeEnv === "production" ? "untrusted-proxy" : "127.0.0.1";
  }
  if (!secretsMatch(trustedProxySecret, headers.get(proxySecretHeader))) {
    return "untrusted-proxy";
  }

  const clientIp = headers.get(proxyClientIpHeader)?.trim();
  return clientIp && isIP(clientIp) ? clientIp : "untrusted-proxy";
}

export const trustedProxyHeaders = {
  secret: proxySecretHeader,
  clientIp: proxyClientIpHeader
};
