"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { formatJalaliDate } from "@/lib/format";

type PurchaseRequest = {
  _id: string;
  clinicName: string;
  applicantName: string;
  email: string;
  phone: string;
  city?: string;
  address?: string;
  specialty?: string;
  notes?: string;
  planId: "BASIC" | "PRO" | "PREMIUM" | "CLINIC";
  billingCycle: "MONTHLY" | "YEARLY";
  createdAt: string;
};

type Credentials = { panelId: string; email: string; initialPassword: string };
const planNames = {
  BASIC: "پایه",
  PRO: "حرفه‌ای",
  PREMIUM: "پریمیوم",
  CLINIC: "کلینیک",
};
const errorMessage = (value: unknown) =>
  typeof value === "object" && value && "error" in value
    ? String(value.error)
    : "درخواست ناموفق بود.";
function csrfHeaders(): Record<string, string> {
  const token = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrf_token="))
    ?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

export function AdminPurchaseRequestManagement() {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { panelId: string; initialPassword: string; amount: string }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        "/api/admin/purchase-requests?status=PENDING&limit=100",
        { cache: "no-store" },
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(errorMessage(payload));
      setRequests(payload.requests as PurchaseRequest[]);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "دریافت درخواست‌ها ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function draftFor(request: PurchaseRequest) {
    return (
      drafts[request._id] || { panelId: "", initialPassword: "", amount: "" }
    );
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
    request: PurchaseRequest,
  ) {
    event.preventDefault();
    if (saving) return;
    const draft = draftFor(request);
    setSaving(request._id);
    setError(null);
    setCredentials(null);
    try {
      const response = await fetch("/api/admin/purchase-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          action: "provision",
          requestId: request._id,
          panelId: draft.panelId,
          initialPassword: draft.initialPassword,
          amount: Number(draft.amount),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(errorMessage(payload));
      setCredentials(payload.credentials as Credentials);
      setDrafts((current) => {
        const next = { ...current };
        delete next[request._id];
        return next;
      });
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "صدور دسترسی ناموفق بود.",
      );
    } finally {
      setSaving(null);
    }
  }

  async function reject(request: PurchaseRequest) {
    if (saving || !window.confirm("این درخواست رد شود؟")) return;
    setSaving(request._id);
    setError(null);
    try {
      const response = await fetch("/api/admin/purchase-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action: "reject", requestId: request._id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(errorMessage(payload));
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "رد درخواست ناموفق بود.",
      );
    } finally {
      setSaving(null);
    }
  }

  return (
    <section className="space-y-5" dir="rtl">
      <header>
        <p className="text-sm text-app-muted">
          درخواست‌های ثبت‌شده از صفحه تعرفه‌ها
        </p>
        <h1 className="mt-1 text-2xl font-bold">درخواست‌های خرید پنل</h1>
      </header>
      {credentials ? (
        <section
          role="status"
          className="space-y-3 rounded-app border border-emerald-300 bg-emerald-50 p-5 text-emerald-950"
        >
          <h2 className="font-bold">
            پنل ساخته شد؛ این اطلاعات را امن و مستقیم به پزشک بدهید
          </h2>
          <p>
            شناسه پنل:{" "}
            <bdi dir="ltr" className="font-mono">
              {credentials.panelId}
            </bdi>
          </p>
          <p>
            ایمیل ورود: <bdi dir="ltr">{credentials.email}</bdi>
          </p>
          <p>
            رمز اولیه:{" "}
            <bdi dir="ltr" className="font-mono">
              {credentials.initialPassword}
            </bdi>
          </p>
          <p className="text-sm">
            رمز اولیه پس از بستن یا تازه‌سازی این صفحه دوباره نمایش داده
            نمی‌شود؛ پزشک پس از ورود می‌تواند رمز خودش را تغییر دهد.
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setCredentials(null)}
          >
            بستن اطلاعات ورود
          </Button>
        </section>
      ) : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      {loading ? (
        <LoadingState label="در حال دریافت درخواست‌ها…" />
      ) : requests.length ? (
        <div className="space-y-4">
          {requests.map((request) => {
            const draft = draftFor(request);
            const setDraft = (key: keyof typeof draft, value: string) =>
              setDrafts((current) => ({
                ...current,
                [request._id]: { ...draft, [key]: value },
              }));
            return (
              <article
                key={request._id}
                className="space-y-4 rounded-app border border-app-border bg-white p-5 shadow-app"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">{request.clinicName}</h2>
                    <p className="text-sm text-app-muted">
                      {request.applicantName} ·{" "}
                      {request.specialty || "تخصص ثبت نشده"}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-sm">
                    در انتظار بررسی
                  </span>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    ایمیل: <bdi dir="ltr">{request.email}</bdi>
                  </div>
                  <div>
                    تماس: <bdi dir="ltr">{request.phone}</bdi>
                  </div>
                  <div>شهر: {request.city || "—"}</div>
                  <div>
                    طرح: {planNames[request.planId]} ·{" "}
                    {request.billingCycle === "YEARLY" ? "سالانه" : "ماهانه"}
                  </div>
                  <div>ثبت: {formatJalaliDate(request.createdAt)}</div>
                  <div>نشانی: {request.address || "—"}</div>
                </dl>
                {request.notes ? (
                  <p className="rounded bg-slate-50 p-3 text-sm">
                    توضیحات: {request.notes}
                  </p>
                ) : null}
                <form
                  onSubmit={(event) => void submit(event, request)}
                  className="grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <label className="text-sm">
                    شناسه پنل را تعیین کنید
                    <input
                      required
                      minLength={3}
                      maxLength={50}
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      dir="ltr"
                      value={draft.panelId}
                      onChange={(event) =>
                        setDraft("panelId", event.target.value.toLowerCase())
                      }
                      className="mt-1 min-h-11 w-full rounded-app border px-3"
                      placeholder="clinic-example"
                    />
                  </label>
                  <label className="text-sm">
                    رمز اولیه
                    <input
                      required
                      minLength={12}
                      type="password"
                      autoComplete="new-password"
                      value={draft.initialPassword}
                      onChange={(event) =>
                        setDraft("initialPassword", event.target.value)
                      }
                      className="mt-1 min-h-11 w-full rounded-app border px-3"
                    />
                  </label>
                  <label className="text-sm">
                    مبلغ توافق‌شده (ریال)
                    <input
                      required
                      min="1"
                      type="number"
                      inputMode="numeric"
                      value={draft.amount}
                      onChange={(event) =>
                        setDraft("amount", event.target.value)
                      }
                      className="mt-1 min-h-11 w-full rounded-app border px-3"
                    />
                  </label>
                  <div className="flex items-end gap-2">
                    <Button type="submit" disabled={saving === request._id}>
                      {saving === request._id
                        ? "در حال صدور…"
                        : "ساخت پنل و صدور دسترسی"}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={saving === request._id}
                      onClick={() => void reject(request)}
                    >
                      رد
                    </Button>
                  </div>
                </form>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="درخواست در انتظاری وجود ندارد"
          description="با ثبت فرم خرید توسط متقاضی، درخواست اینجا نمایش داده می‌شود."
        />
      )}
    </section>
  );
}
