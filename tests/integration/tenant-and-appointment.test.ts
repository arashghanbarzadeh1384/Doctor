import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { openTestDatabase, clearTestDatabase, closeTestDatabase } from "./database";
import { Appointment } from "@/models/Appointment";
import { appointmentSlotReservation } from "@/lib/appointment-slots";
import { Patient } from "@/models/Patient";
import { Tenant } from "@/models/Tenant";
import { User } from "@/models/User";
import { withTenantQuotaTransaction } from "@/lib/plan-limits";

beforeAll(async () => {
  await openTestDatabase([Tenant, User, Patient, Appointment]);
}, 60_000);

beforeEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await closeTestDatabase();
});

describe("real MongoDB tenant boundaries", () => {
  it("cannot resolve a tenant-B patient with tenant-A criteria", async () => {
    const tenantA = await Tenant.create({ name: "Tenant A", slug: "tenant-a" });
    const tenantB = await Tenant.create({ name: "Tenant B", slug: "tenant-b" });
    const patientB = await Patient.create({
      tenantId: tenantB._id,
      nationalId: "1234567890",
      firstName: "Sara",
      lastName: "B",
      phone: "09120000000"
    });

    const leakedPatient = await Patient.findOne({ _id: patientB._id, tenantId: tenantA._id });

    expect(leakedPatient).toBeNull();
  });

  it("allows exactly one concurrent reservation for the same doctor slot", async () => {
    const tenant = await Tenant.create({ name: "Tenant", slug: "tenant" });
    const doctor = await User.create({
      tenantId: tenant._id,
      name: "Doctor",
      email: "doctor@example.test",
      phone: "09121111111",
      passwordHash: "not-used-by-this-test",
      role: "DOCTOR"
    });
    const patient = await Patient.create({
      tenantId: tenant._id,
      nationalId: "1234567891",
      firstName: "Ali",
      lastName: "A",
      phone: "09122222222"
    });
    const date = new Date("2026-09-21T00:00:00.000Z");
    const reservation = appointmentSlotReservation(date, "09:00", "09:30");
    const input = {
      tenantId: tenant._id,
      doctorId: doctor._id,
      patientId: patient._id,
      date,
      ...reservation,
      startTime: "09:00",
      endTime: "09:30",
      type: "VISIT"
    };

    const results = await Promise.allSettled(Array.from({ length: 10 }, () => Appointment.create(input)));
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(9);
    for (const result of rejected) {
      if (result.status === "rejected") expect(result.reason.code).toBe(11000);
    }
    expect(await Appointment.countDocuments({ tenantId: tenant._id })).toBe(1);
  });

  it("does not allow concurrent patient creation to exceed the tenant plan", async () => {
    const tenant = await Tenant.create({ name: "Quota Tenant", slug: "quota-tenant" });
    await Patient.insertMany(Array.from({ length: 249 }, (_, index) => ({
      tenantId: tenant._id,
      nationalId: `quota-${index}`,
      firstName: "Existing",
      lastName: "Patient",
      phone: "09120000000"
    })));

    const attempts = Array.from({ length: 10 }, (_, index) => withTenantQuotaTransaction(
      String(tenant._id),
      "patients",
      1,
      (session) => Patient.countDocuments({ tenantId: tenant._id }).session(session),
      async (session) => Patient.create([{
        tenantId: tenant._id,
        nationalId: `new-${index}`,
        firstName: "New",
        lastName: "Patient",
        phone: "09121111111"
      }], { session })
    ));

    const results = await Promise.allSettled(attempts);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(9);
    expect(await Patient.countDocuments({ tenantId: tenant._id })).toBe(250);
  }, 60_000);
});
