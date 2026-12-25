import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { signSession } from "@/lib/auth";
import { GET } from "@/app/api/v1/staff/route";

const doubles = vi.hoisted(() => ({ findById: vi.fn(), find: vi.fn(), tenantFindById: vi.fn() }));
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/User", () => ({ User: { findById: doubles.findById, find: doubles.find } }));
vi.mock("@/models/Tenant", () => ({ Tenant: { findById: doubles.tenantFindById } }));

const tenantId = "000000000000000000000101";

function request(role: "CLINIC_OWNER" | "DOCTOR" | "RECEPTIONIST", permissions: string[] = []) {
  const token = signSession({ userId: "000000000000000000000001", tenantId, role, permissions, tokenVersion: 0 });
  return new NextRequest("http://localhost/api/v1/staff", { headers: { cookie: `session_token=${token}` } });
}

beforeEach(() => {
  vi.resetAllMocks();
  doubles.findById.mockReturnValue({
    select: () => ({
      lean: () => Promise.resolve({ tenantId, role: "RECEPTIONIST", permissions: ["staff:manage"], status: "ACTIVE", sessionVersion: 0, patientId: null })
    })
  });
  doubles.tenantFindById.mockReturnValue({ select: () => ({ lean: () => Promise.resolve({ ownerId: "000000000000000000000002" }) }) });
});

describe("staff authorization", () => {
  it("does not allow a stored staff permission to escalate a receptionist", async () => {
    const response = await GET(request("RECEPTIONIST", ["staff:manage"]));
    expect(response.status).toBe(403);
    expect(doubles.find).not.toHaveBeenCalled();
  });

  it("uses a tenant-scoped role filter for a clinic owner", async () => {
    doubles.findById.mockReturnValue({
      select: () => ({
        lean: () => Promise.resolve({ tenantId, role: "CLINIC_OWNER", permissions: [], status: "ACTIVE", sessionVersion: 0, patientId: null })
      })
    });
    doubles.find.mockReturnValue({
      select: () => ({ sort: () => ({ lean: () => Promise.resolve([]) }) })
    });
    const response = await GET(request("CLINIC_OWNER"));
    expect(response.status).toBe(200);
    const filter = doubles.find.mock.calls[0][0];
    expect(String(filter.tenantId)).toBe(tenantId);
    expect(filter.role).toMatchObject({ $in: ["DOCTOR", "RECEPTIONIST", "ACCOUNTANT"] });
  });

  it("grants owner permissions to the doctor recorded as the workspace owner", async () => {
    doubles.findById.mockReturnValue({
      select: () => ({
        lean: () => Promise.resolve({ tenantId, role: "DOCTOR", workspaceOwner: true, permissions: [], status: "ACTIVE", sessionVersion: 0, patientId: null })
      })
    });
    doubles.tenantFindById.mockReturnValue({ select: () => ({ lean: () => Promise.resolve({ ownerId: "000000000000000000000001" }) }) });
    doubles.find.mockReturnValue({ select: () => ({ sort: () => ({ lean: () => Promise.resolve([]) }) }) });

    const response = await GET(request("DOCTOR"));

    expect(response.status).toBe(200);
    expect(String(doubles.find.mock.calls[0][0].tenantId)).toBe(tenantId);
  });

  it("does not grant owner permissions to another doctor in the workspace", async () => {
    doubles.findById.mockReturnValue({
      select: () => ({
        lean: () => Promise.resolve({ tenantId, role: "DOCTOR", permissions: ["staff:manage"], status: "ACTIVE", sessionVersion: 0, patientId: null })
      })
    });

    const response = await GET(request("DOCTOR", ["staff:manage"]));

    expect(response.status).toBe(403);
    expect(doubles.find).not.toHaveBeenCalled();
  });
});
