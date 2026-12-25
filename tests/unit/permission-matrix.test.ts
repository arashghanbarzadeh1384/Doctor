import { describe, expect, it } from "vitest";
import { hasPermission, type Role } from "@/lib/tenant";
import { checkPermission, type AuthedContext } from "@/lib/api";

function allow(role: Role, permission: Parameters<typeof hasPermission>[1]) {
  return hasPermission(role, permission);
}

describe("RBAC permission matrix", () => {
  it("grants role-based read/write capabilities", () => {
    expect(allow("SUPER_ADMIN", "read:all")).toBe(true);
    expect(allow("SUPER_ADMIN", "write:all")).toBe(true);
    expect(allow("CLINIC_OWNER", "patient:read")).toBe(true);
    expect(allow("CLINIC_OWNER", "finance:write")).toBe(true);
    expect(allow("PATIENT", "patient:write")).toBe(false);
    expect(allow("DOCTOR", "patient:write")).toBe(false);
    expect(allow("DOCTOR", "patient:read")).toBe(true);
    expect(allow("RECEPTIONIST", "finance:write")).toBe(true);
    expect(allow("RECEPTIONIST", "billing:manage")).toBe(false);
    expect(allow("RECEPTIONIST", "staff:manage")).toBe(false);
    expect(allow("RECEPTIONIST", "onboarding:manage")).toBe(false);
    expect(allow("RECEPTIONIST", "emr:write")).toBe(false);
  });

  it("supports read/write wildcard permissions through role config", () => {
    expect(allow("CLINIC_OWNER", "patient:read")).toBe(true);
    expect(allow("DOCTOR", "emr:write")).toBe(true);
    expect(allow("RECEPTIONIST", "staff:manage")).toBe(false);
    expect(allow("DOCTOR", "staff:manage")).toBe(false);
    expect(allow("CLINIC_OWNER", "staff:manage")).toBe(true);
  });

  it("does not let stored permissions escalate a role", () => {
    const permissionContext: AuthedContext = {
      tenantId: "000000000000000000000001",
      userId: "000000000000000000000001",
      role: "PATIENT",
      permissions: ["finance:write", "patient:read"],
      patientId: null
    };

    const denied = checkPermission(permissionContext, "finance:write");
    expect(denied?.status).toBe(403);

    const deniedRead = checkPermission(permissionContext, "patient:read");
    expect(deniedRead).toBeNull();
  });
});
