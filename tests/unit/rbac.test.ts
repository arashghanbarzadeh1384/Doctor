import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as createPatient } from "../../app/api/v1/patients/route";
import { signSession } from "../../lib/auth";
import { User as UserModel } from "@/models/User";
import { Tenant as TenantModel } from "@/models/Tenant";

vi.mock("@/lib/db", () => ({
  connectToDatabase: vi.fn(async () => undefined),
  tenantFilter: (tenantId: string | null | undefined, query?: Record<string, unknown>) => {
    if (!tenantId) {
      throw new Error("TENANT_CONTEXT_MISSING");
    }
    return { ...query, tenantId };
  }
}));

vi.mock("@/models/User", () => ({
  User: {
    findById: vi.fn()
  }
}));

vi.mock("@/models/Tenant", () => ({
  Tenant: {
    findById: vi.fn()
  }
}));

function buildSessionCookie(tenantId: string, role: string, permissions: string[]) {
  const token = signSession({
    userId: "000000000000000000000001",
    tenantId,
    role,
    permissions,
    tokenVersion: 0
  });

  return new Headers({ cookie: `session_token=${token}` });
}

describe("RBAC", () => {
  const mockedUser = vi.mocked(UserModel);
  const mockedTenant = vi.mocked(TenantModel);
  beforeEach(() => {
    mockedTenant.findById = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue({ status: "ACTIVE", deletedAt: null })
    } as never);
    mockedUser.findById = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue({
        _id: "000000000000000000000001",
        tenantId: "000000000000000000000002",
        role: "PATIENT",
        permissions: ["patient:read"],
        patientId: null,
        sessionVersion: 0,
        status: "ACTIVE"
      } as never)
    } as never);
  });

  it("denies patient role from creating patient records", async () => {
    const body = {
      tenantId: "000000000000000000000002",
      nationalId: "4444444444",
      firstName: "Noor",
      lastName: "Test",
      phone: "09121111111"
    };

    const res = await createPatient(
      new NextRequest("http://localhost/api/v1/patients", {
        method: "POST",
        headers: buildSessionCookie("000000000000000000000002", "PATIENT", ["patient:read"]),
        body: JSON.stringify(body)
      })
    );

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "WORKSPACE_ROLE_DISABLED" });
  });

  it("blocks active sessions when their clinic is suspended", async () => {
    mockedTenant.findById = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue({ status: "SUSPENDED", deletedAt: null })
    } as never);

    const res = await createPatient(
      new NextRequest("http://localhost/api/v1/patients", {
        method: "POST",
        headers: buildSessionCookie("000000000000000000000002", "PATIENT", ["patient:read"]),
        body: JSON.stringify({})
      })
    );

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "TENANT_SUSPENDED" });
  });
});
