"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useSafeErrorState } from "@/components/ui/use-safe-error-state";
import { useTenant } from "@/lib/tenant-context";

export function AdminLoginForm() {
  const router = useRouter();
  const { refresh } = useTenant();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useSafeErrorState();
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw result;
      await refresh();
      router.replace("/admin/tenants");
      router.refresh();
    } catch (reason) {
      setError(reason);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-5">
      <form
        onSubmit={submit}
        className="w-full space-y-5 rounded-app border border-app-border bg-white p-6 shadow-app-md sm:p-8"
      >
        <header>
          <p className="text-sm text-app-muted">مدیریت پلتفرم</p>
          <h1 className="mt-1 text-2xl font-bold">ورود سوپرادمین</h1>
          <p className="mt-2 text-sm text-app-muted">
            با حساب مدیر سامانه وارد شوید.
          </p>
        </header>
        {error ? (
          <p
            role="alert"
            className="rounded-app border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
          >
            {error}
          </p>
        ) : null}
        <label className="block text-sm font-medium">
          ایمیل
          <input
            required
            type="email"
            autoComplete="username"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
          />
        </label>
        <label className="block text-sm font-medium">
          رمز عبور
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-app border border-slate-300 px-3"
          />
        </label>
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "در حال ورود…" : "ورود به مدیریت سامانه"}
        </Button>
      </form>
    </main>
  );
}
