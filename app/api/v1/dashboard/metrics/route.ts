import { NextRequest } from "next/server";
import { trusted } from "mongoose";
import { Appointment } from "@/models/Appointment";
import { Invoice } from "@/models/Invoice";
import { Patient } from "@/models/Patient";
import { Payment } from "@/models/Payment";
import { requireTenantContext, withAuth } from "@/lib/api";
import { hasPermission } from "@/lib/tenant";
import { toObjectId } from "@/lib/tenant-query";

const timeZone = "Asia/Tehran";

function calendarDayInTehran(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return new Date(Date.UTC(value("year"), value("month") - 1, value("day")));
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function zeroFilledSeries(rows: Array<{ _id: string; count?: number; amount?: number }>, start: Date, end: Date, value: "count" | "amount") {
  const values = new Map(rows.map((row) => [row._id, row[value] || 0]));
  const series: Array<{ date: string; value: number }> = [];
  for (let cursor = new Date(start); cursor < end; cursor = addDays(cursor, 1)) {
    const date = dayKey(cursor);
    series.push({ date, value: values.get(date) || 0 });
  }
  return series;
}

export async function GET(req: NextRequest) {
  return withAuth(req, async (ctx) => {
    const tenantId = requireTenantContext(ctx);
    const tenantObjectId = toObjectId(tenantId);
    const today = calendarDayInTehran(new Date());
    const tomorrow = addDays(today, 1);
    const weekStart = addDays(today, -6);
    const monthStart = addDays(today, -29);
    const yearStart = addDays(today, -364);
    const upcomingEnd = addDays(today, 8);
    const canReadPatients = ctx.role !== "PATIENT" && hasPermission(ctx.role, "patient:read");
    const canReadAppointments = hasPermission(ctx.role, "appointment:write");
    const canReadFinance = hasPermission(ctx.role, "finance:write");

    const patientMetrics = canReadPatients
      ? Promise.all([
          Patient.countDocuments({ tenantId: tenantObjectId }),
          Patient.countDocuments({ tenantId: tenantObjectId, createdAt: trusted({ $gte: today, $lt: tomorrow }) }),
          Patient.aggregate<{ _id: string; count: number }>([
            { $match: { tenantId: tenantObjectId, createdAt: { $gte: monthStart, $lt: tomorrow } } },
            { $group: { _id: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: "UTC" } }, count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
          ])
        ])
      : Promise.resolve(null);

    const appointmentMetrics = canReadAppointments
      ? Promise.all([
          Appointment.aggregate<{ _id: string; total: number; completed: number; cancelled: number }>([
            { $match: { tenantId: tenantObjectId, date: { $gte: today, $lt: tomorrow } } },
            { $group: { _id: null, total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } }, cancelled: { $sum: { $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0] } } } }
          ]),
          Appointment.find({
            tenantId: tenantObjectId,
            date: trusted({ $gte: today, $lt: upcomingEnd }),
            status: trusted({ $ne: "CANCELLED" })
          })
            .select("patientId doctorId date startTime endTime type status")
            .sort({ date: 1, startTime: 1 })
            .limit(8)
            .lean(),
          Appointment.aggregate<{ _id: string; count: number }>([
            { $match: { tenantId: tenantObjectId, date: { $gte: weekStart, $lt: tomorrow } } },
            { $group: { _id: { $dateToString: { date: "$date", format: "%Y-%m-%d", timezone: "UTC" } }, count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
          ])
        ])
      : Promise.resolve(null);

    const financeMetrics = canReadFinance
      ? Promise.all([
          Payment.aggregate<{ _id: null; amount: number }>([
            { $match: { tenantId: tenantObjectId, status: "CONFIRMED", confirmedAt: { $gte: today, $lt: tomorrow } } },
            { $group: { _id: null, amount: { $sum: "$amount" } } }
          ]),
          Payment.aggregate<{ _id: null; amount: number }>([
            { $match: { tenantId: tenantObjectId, status: "CONFIRMED", confirmedAt: { $gte: weekStart, $lt: tomorrow } } },
            { $group: { _id: null, amount: { $sum: "$amount" } } }
          ]),
          Payment.aggregate<{ _id: null; amount: number }>([
            { $match: { tenantId: tenantObjectId, status: "CONFIRMED", confirmedAt: { $gte: monthStart, $lt: tomorrow } } },
            { $group: { _id: null, amount: { $sum: "$amount" } } }
          ]),
          Payment.aggregate<{ _id: null; amount: number }>([
            { $match: { tenantId: tenantObjectId, status: "CONFIRMED", confirmedAt: { $gte: yearStart, $lt: tomorrow } } },
            { $group: { _id: null, amount: { $sum: "$amount" } } }
          ]),
          Invoice.aggregate<{ _id: null; amount: number }>([
            { $match: { tenantId: tenantObjectId, status: { $in: ["UNPAID", "PARTIAL"] } } },
            { $group: { _id: null, amount: { $sum: { $subtract: [{ $subtract: ["$amount", "$paidAmount"] }, "$discountAmount"] } } } }
          ]),
          Payment.aggregate<{ _id: string; amount: number }>([
            { $match: { tenantId: tenantObjectId, status: "CONFIRMED", confirmedAt: { $gte: monthStart, $lt: tomorrow } } },
            { $group: { _id: { $dateToString: { date: "$confirmedAt", format: "%Y-%m-%d", timezone: "UTC" } }, amount: { $sum: "$amount" } } },
            { $sort: { _id: 1 } }
          ])
        ])
      : Promise.resolve(null);

    const [patientData, appointmentData, financeData] = await Promise.all([patientMetrics, appointmentMetrics, financeMetrics]);

    return Response.json({
      generatedAt: new Date().toISOString(),
      patients: patientData
        ? { total: patientData[0], newToday: patientData[1], growth: zeroFilledSeries(patientData[2], monthStart, tomorrow, "count") }
        : null,
      appointments: appointmentData
        ? {
            today: appointmentData[0][0] || { total: 0, completed: 0, cancelled: 0 },
            upcoming: appointmentData[1],
            trend: zeroFilledSeries(appointmentData[2], weekStart, tomorrow, "count")
          }
        : null,
      finance: financeData
        ? {
            todayRevenue: financeData[0][0]?.amount || 0,
            weeklyRevenue: financeData[1][0]?.amount || 0,
            monthlyRevenue: financeData[2][0]?.amount || 0,
            yearlyRevenue: financeData[3][0]?.amount || 0,
            outstandingBalance: financeData[4][0]?.amount || 0,
            revenueTrend: zeroFilledSeries(financeData[5], monthStart, tomorrow, "amount")
          }
        : null
    });
  });
}
