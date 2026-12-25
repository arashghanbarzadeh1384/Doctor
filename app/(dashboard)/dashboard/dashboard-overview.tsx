"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpLeft,
  CalendarCheck2,
  CircleDollarSign,
  Clock3,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { useTenant } from "@/lib/tenant-context";
import { formatCurrency, formatJalaliDate, formatNumber } from "@/lib/format";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { RevenueTrendChart } from "@/components/dashboard/revenue-trend-chart";

type SeriesPoint = { date: string; value: number };
type UpcomingAppointment = {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string;
  status: string;
};
type Metrics = {
  patients: { total: number; newToday: number; growth?: SeriesPoint[] } | null;
  appointments: {
    today: { total: number; completed: number; cancelled: number };
    upcoming: UpcomingAppointment[];
    trend?: SeriesPoint[];
  } | null;
  finance: {
    todayRevenue: number;
    weeklyRevenue: number;
    monthlyRevenue: number;
    yearlyRevenue: number;
    outstandingBalance: number;
    revenueTrend?: SeriesPoint[];
  } | null;
};

async function readJson(response: Response) {
  const body: unknown = await response.json();
  if (!response.ok) {
    throw new Error(typeof body === "object" && body !== null && "error" in body ? String(body.error) : "دریافت داده ناموفق بود.");
  }
  return body as Metrics;
}

function MetricCard({
  title,
  value,
  helper,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  helper: string;
  icon: typeof UsersRound;
  tone: "violet" | "rose" | "orange" | "green" | "teal";
}) {
  const tones = {
    violet: "bg-violet-100 text-violet-700",
    rose: "bg-rose-100 text-rose-700",
    orange: "bg-orange-100 text-orange-700",
    green: "bg-emerald-100 text-emerald-700",
    teal: "bg-teal-100 text-teal-700",
  };
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,.035)] transition hover:-translate-y-0.5 hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1 text-right">
          <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">{title}</p>
          <p className="mt-2 truncate text-2xl font-extrabold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1.5 truncate text-[11px] text-slate-400 sm:text-xs">{helper}</p>
        </div>
      </div>
    </article>
  );
}

export function DashboardOverview() {
  const { isLoading: sessionLoading, userRole } = useTenant();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(null);
    try {
      setMetrics(await fetch("/api/v1/dashboard/metrics", { cache: "no-store" }).then(readJson));
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "دریافت داده ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading) void load();
  }, [sessionLoading, load]);

  if (sessionLoading || loading) return <LoadingState label="در حال آماده‌سازی نمای کلی…" />;
  if (failed || !metrics) return <ErrorState message={failed || "دریافت داده ناموفق بود."} retry={() => void load()} />;

  const roleGreeting = userRole === "RECEPTIONIST" ? "خوش آمدید، روز خوبی داشته باشید" : "خوش آمدید، روز پرباری داشته باشید";
  const statusLabels: Record<string, string> = { SCHEDULED: "در انتظار", COMPLETED: "تکمیل‌شده", CANCELLED: "لغوشده", NO_SHOW: "عدم مراجعه" };
  const statusStyles: Record<string, string> = { SCHEDULED: "bg-blue-50 text-blue-700", COMPLETED: "bg-emerald-50 text-emerald-700", CANCELLED: "bg-rose-50 text-rose-700", NO_SHOW: "bg-amber-50 text-amber-700" };

  return (
    <section className="space-y-6 sm:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm text-slate-500">{formatJalaliDate(new Date(), { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p><h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{roleGreeting}</h2><p className="mt-1 text-sm text-slate-500">خلاصه‌ای از وضعیت امروز مطب شما</p></div>
        <Link href="/dashboard/appointments" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#10131c] px-4 text-sm font-semibold text-white transition hover:bg-slate-800"><CalendarCheck2 className="size-4" />مشاهدهٔ نوبت‌ها<ArrowUpLeft className="size-4" /></Link>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.appointments ? <MetricCard title="نوبت‌های امروز" value={formatNumber(metrics.appointments.today.total)} helper={`${formatNumber(metrics.appointments.today.completed)} تکمیل‌شده · ${formatNumber(metrics.appointments.today.cancelled)} لغوشده`} icon={CalendarCheck2} tone="violet" /> : null}
        {metrics.patients ? <MetricCard title="بیماران ثبت‌شده" value={formatNumber(metrics.patients.total)} helper={`${formatNumber(metrics.patients.newToday)} پروندهٔ جدید امروز`} icon={UsersRound} tone="green" /> : null}
        {metrics.finance ? <MetricCard title="دریافت روزانه" value={formatCurrency(metrics.finance.todayRevenue)} helper="پرداخت‌های تأییدشدهٔ امروز" icon={CircleDollarSign} tone="orange" /> : null}
        {metrics.finance ? <MetricCard title="ماندهٔ قابل دریافت" value={formatCurrency(metrics.finance.outstandingBalance)} helper="فاکتورهای پرداخت‌نشده یا ناقص" icon={CircleDollarSign} tone="rose" /> : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,.9fr)]">
        <div className="space-y-5">
          {metrics.finance ? (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,.035)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold text-slate-900">دریافت روزانه</h3><p className="mt-1 text-xs text-slate-500">روند پرداخت‌های تأییدشده در ۳۰ روز اخیر</p></div><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700">۳۰ روز اخیر</span></div>
              <RevenueTrendChart points={metrics.finance.revenueTrend || []} compact />
            </section>
          ) : null}
          {metrics.finance ? (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,.035)] sm:p-6">
              <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold text-slate-900">خلاصهٔ دریافت‌ها</h3><p className="mt-1 text-xs text-slate-500">پرداخت‌های تأییدشده</p></div><Link href="/dashboard/finance" className="text-xs font-semibold text-teal-700 hover:text-teal-900">رفتن به امور مالی</Link></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <RevenueSummary title="هفتگی" value={metrics.finance.weeklyRevenue} helper="۷ روز اخیر" />
                <RevenueSummary title="ماهانه" value={metrics.finance.monthlyRevenue} helper="۳۰ روز اخیر" />
                <RevenueSummary title="سالانه" value={metrics.finance.yearlyRevenue} helper="۳۶۵ روز اخیر" />
              </div>
            </section>
          ) : null}
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,.035)]">
          <div className="flex items-start justify-between border-b border-slate-100 p-5"><div><h3 className="font-bold text-slate-900">نوبت‌های پیش‌رو</h3><p className="mt-1 text-xs text-slate-500">هشت نوبت بعدی در بازهٔ هفت‌روزه</p></div><span className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Clock3 className="size-4" /></span></div>
          {!metrics.appointments ? <p className="p-5 text-sm text-slate-500">این بخش برای نقش کاربری شما در دسترس نیست.</p> : metrics.appointments.upcoming.length === 0 ? <p className="p-5 text-sm text-slate-500">در این بازه نوبتی ثبت نشده است.</p> : (
            <ul className="divide-y divide-slate-100">
              {metrics.appointments.upcoming.map((appointment) => <li key={appointment._id} className="flex items-center gap-3 p-4 transition hover:bg-slate-50/70"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><CalendarCheck2 className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold text-slate-800">{appointment.type}</p><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-medium ${statusStyles[appointment.status] || "bg-slate-100 text-slate-600"}`}>{statusLabels[appointment.status] || "نامشخص"}</span></div><p className="mt-1 text-xs text-slate-500">{formatJalaliDate(appointment.date)} · {appointment.startTime} تا {appointment.endTime}</p></div></li>)}
            </ul>
          )}
          <Link href="/dashboard/appointments" className="flex items-center justify-center gap-2 border-t border-slate-100 p-4 text-sm font-semibold text-teal-700 transition hover:bg-teal-50/50">همهٔ نوبت‌ها<ArrowUpLeft className="size-4" /></Link>
        </section>
      </div>
    </section>
  );
}

function RevenueSummary({ title, value, helper }: { title: string; value: number; helper: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">دریافت {title}</p><p className="mt-2 truncate text-lg font-bold text-slate-900">{formatCurrency(value)}</p><p className="mt-1 text-[11px] text-slate-400">{helper}</p></div>;
}
