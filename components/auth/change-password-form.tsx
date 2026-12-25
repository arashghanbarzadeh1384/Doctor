"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

function csrfHeaders(): Record<string, string> {
  const token = document.cookie.split("; ").find((item) => item.startsWith("csrf_token="))?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

export function ChangePasswordForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (newPassword !== confirm) {
      setError("رمز جدید و تکرار آن یکسان نیست.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/v1/account/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result?.error === "string" ? result.error : "تغییر رمز ناموفق بود.");
      window.alert("رمز عبور تغییر کرد. برای امنیت، دوباره وارد شوید.");
      router.replace("/login");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تغییر رمز ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="rounded-app border border-app-border bg-white p-5 shadow-app" dir="rtl">
    <h2 className="text-lg font-bold">تغییر رمز عبور حساب خودم</h2>
    <p className="mt-1 text-sm text-app-muted">برای تغییر رمز، رمز فعلی را تأیید کنید. با تغییر رمز، نشست‌های ورود قبلی باطل می‌شوند.</p>
    <form onSubmit={(event) => void submit(event)} className="mt-4 grid gap-3 sm:max-w-xl">
      <label className="text-sm font-medium">رمز فعلی<input type="password" required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 min-h-11 w-full rounded-app border px-3" /></label>
      <label className="text-sm font-medium">رمز جدید (حداقل ۱۲ نویسه)<input type="password" required minLength={12} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 min-h-11 w-full rounded-app border px-3" /></label>
      <label className="text-sm font-medium">تکرار رمز جدید<input type="password" required minLength={12} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-1 min-h-11 w-full rounded-app border px-3" /></label>
      {error ? <p role="alert" className="rounded-app border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p> : null}
      <div><Button type="submit" disabled={saving}>{saving ? "در حال ذخیره…" : "تغییر رمز عبور"}</Button></div>
    </form>
  </section>;
}
