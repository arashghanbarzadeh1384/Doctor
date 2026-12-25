"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

const plans = ["BASIC", "PRO", "PREMIUM", "CLINIC"] as const;
type Plan = typeof plans[number];
const planTitles: Record<Plan, string> = { BASIC: "پایه", PRO: "حرفه‌ای", PREMIUM: "پریمیوم", CLINIC: "کلینیک" };
const blankForm = { clinicName: "", applicantName: "", email: "", phone: "", city: "", address: "", specialty: "", notes: "", planId: "BASIC" as Plan, billingCycle: "MONTHLY" as "MONTHLY" | "YEARLY" };

export function PurchaseRequestForm() {
  const searchParams = useSearchParams();
  const [form, setForm] = useState(blankForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    const plan = searchParams.get("plan");
    if (plans.includes(plan as Plan)) setForm((current) => ({ ...current, planId: plan as Plan }));
  }, [searchParams]);

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.set(key, value));
      const response = await fetch("/api/auth/register", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result?.error === "string" ? result.error : "ثبت درخواست ناموفق بود.");
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ثبت درخواست ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-3xl px-4 py-10" dir="rtl">
    <section className="rounded-lg border border-app-border bg-white p-6 shadow-app-md sm:p-8">
      {sent ? <><h1 className="text-2xl font-bold">درخواست خرید ثبت شد</h1><div role="status" className="mt-5 space-y-3 rounded-app border border-emerald-200 bg-emerald-50 p-4 text-sm leading-7 text-emerald-950"><p>مدیریت درخواست شما را بررسی می‌کند. تا زمان تأیید و تحویل شناسه پنل و رمز اولیه، حساب کاربری ساخته نمی‌شود و امکان ورود ندارید.</p><p>بعد از دریافت اطلاعات ورود، با شناسه پنل، ایمیل و رمز اولیه وارد شوید؛ سپس می‌توانید رمز را از بخش تنظیمات تغییر دهید.</p></div><Link href="/login" className="mt-5 inline-flex text-sm text-app-primary underline">رفتن به صفحه ورود</Link></> : <>
        <h1 className="text-2xl font-bold">درخواست خرید پنل پزشکی</h1>
        <p className="mt-2 text-sm leading-6 text-app-muted">اطلاعات مطب و طرح موردنظر را ثبت کنید. شناسه پنل و اطلاعات ورود را مدیریت پس از بررسی برای شما صادر می‌کند.</p>
        <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
          <Field label="نام مطب یا کلینیک" required value={form.clinicName} onChange={(v) => update("clinicName", v)} maxLength={160} />
          <Field label="نام و نام خانوادگی پزشک" required value={form.applicantName} onChange={(v) => update("applicantName", v)} maxLength={120} />
          <Field label="ایمیل تماس" type="email" required value={form.email} onChange={(v) => update("email", v)} maxLength={254} />
          <Field label="شماره تماس" type="tel" required value={form.phone} onChange={(v) => update("phone", v)} maxLength={30} />
          <Field label="شهر" value={form.city} onChange={(v) => update("city", v)} maxLength={100} />
          <Field label="تخصص" value={form.specialty} onChange={(v) => update("specialty", v)} maxLength={120} />
          <Field label="نشانی مطب" value={form.address} onChange={(v) => update("address", v)} maxLength={500} />
          <label className="block text-sm font-medium">طرح اشتراک<select value={form.planId} onChange={(event) => update("planId", event.target.value)} className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3">{plans.map((plan) => <option value={plan} key={plan}>{planTitles[plan]}</option>)}</select></label>
          <label className="block text-sm font-medium">دوره اشتراک<select value={form.billingCycle} onChange={(event) => update("billingCycle", event.target.value)} className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3"><option value="MONTHLY">ماهانه</option><option value="YEARLY">سالانه</option></select></label>
          <label className="block text-sm font-medium sm:col-span-2">توضیحات تکمیلی<textarea maxLength={2000} value={form.notes} onChange={(event) => update("notes", event.target.value)} className="mt-1.5 min-h-24 w-full rounded-app border border-slate-300 px-3 py-2" /></label>
          {error ? <p role="alert" className="rounded-app border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 sm:col-span-2">{error}</p> : null}
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2"><Button type="submit" disabled={loading}>{loading ? "در حال ثبت…" : "ثبت درخواست خرید"}</Button><Link href="/login" className="text-sm text-app-primary underline">قبلاً دسترسی گرفته‌اید؟ ورود</Link></div>
        </form>
      </>}
    </section>
  </main>;
}

function Field({ label, value, onChange, type = "text", required = false, maxLength }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; maxLength?: number }) {
  return <label className="block text-sm font-medium">{label}<input type={type} required={required} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 bg-white px-3" /></label>;
}
