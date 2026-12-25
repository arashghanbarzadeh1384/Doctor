import { type NextRequest, NextResponse } from "next/server";

const LOCAL_HOST_SUFFIXES = ["localhost", "127.0.0.1", "localhost.com"];

export function resolveTenantSlugFromHost(hostname?: string | null) {
  if (!hostname) return null;
  const normalizedHost = hostname.toLowerCase();
  const parts = normalizedHost.split(":")[0].split(".");
  if (parts.length <= 2) return null;
  const base = parts.slice(0, -2).join(".");
  return base || null;
}

export function resolveTenantByHost(hostname?: string | null) {
  const slug = resolveTenantSlugFromHost(hostname);
  if (!slug) return null;
  return {
    bySubdomain: !LOCAL_HOST_SUFFIXES.includes(hostname ? hostname.toLowerCase().split(":")[0] : "")
      ? slug
      : null
  };
}

export type Permission = "read:all" | "write:all" | "tenant:manage" | "billing:manage" | "staff:manage" | "onboarding:manage" | "patient:read" | "patient:write" | "appointment:write" | "emr:write" | "finance:write";

export type Role = "SUPER_ADMIN" | "DOCTOR" | "CLINIC_OWNER" | "RECEPTIONIST" | "ACCOUNTANT" | "PATIENT";

export const rolePermissions: Record<Role, Permission[]> = {
  SUPER_ADMIN: ["read:all", "write:all", "tenant:manage", "billing:manage", "staff:manage", "onboarding:manage", "patient:read", "patient:write", "appointment:write", "emr:write", "finance:write"],
  CLINIC_OWNER: ["staff:manage", "onboarding:manage", "billing:manage", "patient:read", "patient:write", "appointment:write", "emr:write", "finance:write"],
  DOCTOR: ["patient:read", "emr:write", "appointment:write"],
  RECEPTIONIST: ["patient:read", "patient:write", "appointment:write", "finance:write"],
  ACCOUNTANT: ["finance:write", "patient:read"],
  PATIENT: ["patient:read"]
};

export function hasPermission(role: Role, permission: Permission) {
  const effectivePermissions = rolePermissions[role] || [];
  if (effectivePermissions.includes(permission)) {
    return true;
  }
  const action = permission.split(":")[1];
  if (action === "read") {
    return effectivePermissions.includes("read:all");
  }
  if (action === "write") {
    return effectivePermissions.includes("write:all");
  }
  return false;
}
