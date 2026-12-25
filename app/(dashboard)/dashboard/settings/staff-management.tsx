"use client";

import { useSafeErrorState } from "@/components/ui/use-safe-error-state";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useTenant } from "@/lib/tenant-context";

type StaffRole = "RECEPTIONIST";
type StaffStatus = "ACTIVE" | "INACTIVE" | "BLOCKED";
type WorkingHour = { day: number; startTime: string; endTime: string; enabled: boolean };
type StaffMember = { _id?: string; id?: string; name: string; email: string; phone: string; role: StaffRole | "DOCTOR" | "ACCOUNTANT"; status: StaffStatus; workingHours: WorkingHour[]; };

const roleLabels: Record<StaffRole | "DOCTOR" | "ACCOUNTANT", string> = { DOCTOR: "پزشک", RECEPTIONIST: "منشی", ACCOUNTANT: "حسابدار قدیمی و غیرفعال" };
const roleDescriptions: Record<StaffRole, string> = { RECEPTIONIST: "دسترسی به بیماران، نوبت‌ها و امور مالی" };
const weekdayLabels = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
const defaultHours: WorkingHour[] = weekdayLabels.map((_, day) => ({ day, startTime: "09:00", endTime: "17:00", enabled: day < 5 }));
const emptyForm = () => ({ name: "", email: "", phone: "", password: "", role: "RECEPTIONIST" as StaffRole, workingHours: defaultHours.map((item) => ({ ...item })) });

function csrfHeaders(): Record<string, string> {
  const token = document.cookie.split("; ").find((item) => item.startsWith("csrf_token="))?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

function apiError(payload: unknown) {
  return typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : "خطای غیرمنتظره رخ داد.";
}

export function StaffManagement() {
  const { userRole, isLoading: sessionLoading } = useTenant();
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useSafeErrorState();
  const canManage = userRole === "CLINIC_OWNER" || userRole === "SUPER_ADMIN";

  const loadMembers = useCallback(async () => {
    if (!canManage) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/staff", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(apiError(payload));
      setMembers((payload.users as StaffMember[]).filter((member) => member.role !== "DOCTOR"));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "دریافت فهرست تیم ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => { if (!sessionLoading) void loadMembers(); }, [sessionLoading, loadMembers]);
  const enabledDays = useMemo(() => form.workingHours.filter((item) => item.enabled).length, [form.workingHours]);

  function updateHours(day: number, patch: Partial<WorkingHour>) {
    setForm((current) => ({ ...current, workingHours: current.workingHours.map((item) => item.day === day ? { ...item, ...patch } : item) }));
  }

  function beginEdit(member: StaffMember) {
    setMessage(null); setError(null); setEditing(member);
    setForm({ name: member.name, email: member.email, phone: member.phone, password: "", role: "RECEPTIONIST", workingHours: member.workingHours.length ? member.workingHours.map((item) => ({ ...item })) : defaultHours.map((item) => ({ ...item })) });
  }

  function resetForm() { setEditing(null); setForm(emptyForm()); setMessage(null); setError(null); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || saving) return;
    setSaving(true); setError(null); setMessage(null);
    const memberId = editing?._id || editing?.id;
    const payload = editing ? { name: form.name, phone: form.phone, role: form.role, workingHours: form.workingHours } : form;
    try {
      const response = await fetch(memberId ? `/api/v1/staff/${memberId}` : "/api/v1/staff", { method: memberId ? "PATCH" : "POST", headers: { "Content-Type": "application/json", ...csrfHeaders() }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(apiError(result));
      setMessage(memberId ? "اطلاعات همکار به‌روزرسانی شد." : "منشی جدید به مطب افزوده شد.");
      setEditing(null); setForm(emptyForm()); await loadMembers();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "ذخیره‌سازی ناموفق بود.");
    } finally { setSaving(false); }
  }

  async function deactivate(member: StaffMember) {
    const memberId = member._id || member.id;
    if (!memberId || saving) return;
    setSaving(true); setError(null); setMessage(null);
    try {
      const response = await fetch(`/api/v1/staff/${memberId}`, { method: "DELETE", headers: csrfHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(apiError(result));
      setMessage("حساب همکار غیرفعال شد و نشست‌های او باطل شدند.");
      await loadMembers();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "غیرفعال‌سازی ناموفق بود.");
    } finally { setSaving(false); }
  }

  if (sessionLoading || loading) return <p className="rounded-lg border border-slate-200 bg-white p-5 text-slate-600">در حال دریافت اعضای تیم…</p>;
  if (!canManage) return <section className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-amber-950"><h2 className="font-bold">دسترسی محدود است</h2><p className="mt-2 text-sm">مدیریت منشی‌ها فقط برای پزشک اصلی مطب مجاز است.</p></section>;

  return (
    <section className="space-y-6">
      <header><h1 className="text-2xl font-bold text-slate-950">مدیریت منشی‌ها</h1><p className="mt-2 text-sm text-slate-600">منشی‌های مطب را اضافه، ویرایش یا غیرفعال کنید. نقش، سطح دسترسی را تعیین می‌کند.</p></header>
      {message ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p> : null}
      {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p> : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(20rem,0.9fr)]">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 p-4"><h2 className="font-bold">منشی‌ها و همکاران</h2><span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{members.length} نفر</span></div>
          {members.length === 0 ? <p className="p-5 text-sm text-slate-600">هنوز منشی‌ای ثبت نشده است.</p> : <ul className="divide-y divide-slate-100">{members.map((member) => {
            const memberId = member._id || member.id || member.email;
            return <li key={memberId} className="flex flex-wrap items-center justify-between gap-4 p-4"><div><h3 className="font-semibold text-slate-900">{member.name}</h3><p className="mt-1 text-sm text-slate-600">{member.email} · {member.phone}</p><p className="mt-1 text-xs text-slate-500">{roleLabels[member.role]} · {member.workingHours.filter((item) => item.enabled).length} روز کاری</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-2 py-1 text-xs ${member.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}>{member.status === "ACTIVE" ? "فعال" : member.status === "BLOCKED" ? "مسدود" : "غیرفعال"}</span><button type="button" onClick={() => beginEdit(member)} disabled={saving} className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50">ویرایش</button>{member.status === "ACTIVE" ? <button type="button" onClick={() => void deactivate(member)} disabled={saving} className="rounded-md bg-rose-700 px-3 py-2 text-sm text-white disabled:opacity-50">غیرفعال‌سازی</button> : null}</div></li>;
          })}</ul>}
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><h2 className="font-bold">{editing ? `ویرایش ${editing.name}` : "افزودن منشی"}</h2>{editing ? <button type="button" onClick={resetForm} className="text-sm text-slate-600 underline">انصراف</button> : null}</div>
          <label className="block text-sm font-medium">نام و نام خانوادگی<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
          <label className="block text-sm font-medium">ایمیل<input required type="email" maxLength={254} disabled={Boolean(editing)} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 disabled:bg-slate-100" /></label>
          <label className="block text-sm font-medium">شماره تماس<input required inputMode="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" /></label>
          {!editing ? <label className="block text-sm font-medium">رمز عبور موقت<input required type="password" minLength={12} maxLength={72} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" /><span className="mt-1 block text-xs font-normal text-slate-500">حداقل ۱۲ کاراکتر. این رمز باید به‌صورت امن به عضو تیم منتقل شود.</span></label> : null}
          <label className="block text-sm font-medium">نقش<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as StaffRole })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"><option value="RECEPTIONIST">منشی</option></select><span className="mt-1 block text-xs font-normal text-slate-500">{roleDescriptions[form.role]}</span></label>
          <fieldset><legend className="text-sm font-medium">ساعات کاری ({enabledDays} روز فعال)</legend><div className="mt-2 space-y-2">{form.workingHours.map((hours) => <div key={hours.day} className="grid grid-cols-[1fr_auto_auto] items-center gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hours.enabled} onChange={(event) => updateHours(hours.day, { enabled: event.target.checked })} />{weekdayLabels[hours.day]}</label><input aria-label={`${weekdayLabels[hours.day]} شروع`} type="time" lang="fa-IR" dir="ltr" disabled={!hours.enabled} value={hours.startTime} onChange={(event) => updateHours(hours.day, { startTime: event.target.value })} className="rounded border border-slate-300 p-1 disabled:bg-slate-100" /><input aria-label={`${weekdayLabels[hours.day]} پایان`} type="time" lang="fa-IR" dir="ltr" disabled={!hours.enabled} value={hours.endTime} onChange={(event) => updateHours(hours.day, { endTime: event.target.value })} className="rounded border border-slate-300 p-1 disabled:bg-slate-100" /></div>)}</div></fieldset>
          <button type="submit" disabled={saving} className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{saving ? "در حال ذخیره…" : editing ? "ذخیرهٔ تغییرات" : "افزودن منشی"}</button>
        </form>
      </div>
    </section>
  );
}
