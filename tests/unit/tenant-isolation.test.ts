import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

import { GET as getPatients } from "../../app/api/v1/patients/route";
import { DELETE as deletePatient } from "../../app/api/v1/patients/[id]/route";
import { signSession } from "../../lib/auth";
import { Patient as PatientModel } from "@/models/Patient";
import { User as UserModel } from "@/models/User";
import { Tenant as TenantModel } from "@/models/Tenant";

vi.mock("@/models/Patient", () => ({
  Patient: {
    create: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    deleteOne: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findById: vi.fn()
  }
}));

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

let patientRecords: Array<{
  _id: string;
  tenantId: string;
  nationalId: string;
  firstName: string;
  lastName: string;
  phone: string;
}> = [];

function mockPatientQuery(filters: { tenantId?: unknown }) {
  const tenantId = filters.tenantId?.toString();
  const patients = patientRecords.filter((patient) => patient.tenantId.toString() === tenantId);
  const chain = {
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(patients)
  };
  return chain;
}

function mockPatientDeleteOne(filter: { tenantId?: unknown; _id?: unknown }) {
  const tenantId = filter.tenantId?.toString();
  const id = filter._id?.toString?.();
  const index = patientRecords.findIndex((patient) => patient._id === id && patient.tenantId === tenantId);
  if (index === -1) return { deletedCount: 0 };
  patientRecords.splice(index, 1);
  return { deletedCount: 1 };
}

function createSessionCookie(tenantId: string, role = "CLINIC_OWNER", permissions = ["patient:read", "patient:write"]) {
  const token = signSession({
    userId: "000000000000000000000000",
    tenantId,
    role,
    permissions,
    tokenVersion: 0
  });
  return new Headers({ cookie: `session_token=${token}` });
}

describe("tenant isolation", () => {
  const mockedPatient = vi.mocked(PatientModel);
  const mockedUser = vi.mocked(UserModel);
  const mockedTenant = vi.mocked(TenantModel);

  beforeEach(() => {
    patientRecords = [
      {
        _id: "000000000000000000000001",
        tenantId: "000000000000000000000101",
        nationalId: "1111111111",
        firstName: "Ali",
        lastName: "A",
        phone: "09120000000"
      },
      {
        _id: "000000000000000000000002",
        tenantId: "000000000000000000000102",
        nationalId: "2222222222",
        firstName: "Sara",
        lastName: "B",
        phone: "09130000000"
      }
    ];

    mockedPatient.find.mockImplementation(mockPatientQuery as never);
    mockedPatient.countDocuments.mockImplementation(((filters: { tenantId?: unknown } | undefined) => {
      const normalized = filters as { tenantId?: unknown } | undefined;
      return Promise.resolve(
        patientRecords.filter((patient) =>
          patient.tenantId.toString() === normalized?.tenantId?.toString()
        ).length
      );
    }) as never);
    mockedPatient.deleteOne.mockImplementation(mockPatientDeleteOne as never);
    mockedTenant.findById = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue({ status: "ACTIVE", deletedAt: null })
    } as never);
    mockedUser.findById = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue({
        _id: "000000000000000000000000",
        tenantId: "000000000000000000000101",
        role: "CLINIC_OWNER",
        permissions: ["patient:read", "patient:write"],
        patientId: null,
        sessionVersion: 0,
        status: "ACTIVE"
      } as never)
    } as never);
  });

  it("prevents B from reading A records", async () => {
    const resA = await getPatients(
      new NextRequest("http://tenant-a.local/api/v1/patients", {
        headers: createSessionCookie("000000000000000000000101", "CLINIC_OWNER", ["patient:read", "patient:write"])
      })
    );

    expect(resA.status).toBe(200);
    const payload = await resA.json();
    expect(Array.isArray(payload.patients)).toBe(true);
    expect(payload.patients).toHaveLength(1);
    expect(payload.patients[0].tenantId).toBe("000000000000000000000101");
  });

  it("prevents deleting patient across tenants", async () => {
    const tenantAId = "000000000000000000000101";
    const patientBId = "000000000000000000000002";

    const resDeleteBWithA = await deletePatient(
      new NextRequest("http://tenant-a.local/api/v1/patients/invalid", {
        method: "DELETE",
        headers: createSessionCookie(tenantAId, "CLINIC_OWNER", ["patient:write"])
      }),
      { params: Promise.resolve({ id: patientBId }) }
    );

    expect(resDeleteBWithA.status).toBe(404);
    const existed = patientRecords.some((patient) => patient._id === patientBId);
    expect(existed).toBe(true);
  });
});
