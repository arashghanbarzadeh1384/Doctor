"use client";

import { useCallback, useEffect, useState } from "react";
import { formatCurrency, formatJalaliDate, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";

type Subscription = {
  _id: string;
  tenantId: string;
  planId: string;
  amount: number;
  billingCycle: "MONTHLY" | "YEARLY";
  status: "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELLED" | "EXPIRED";
  currentPeriodStart: string;
  currentPeriodEnd: string;
  createdAt: string;
};
const statuses: Subscription["status"][] = [
  "ACTIVE",
  "TRIALING",
  "PAST_DUE",
  "CANCELLED",
  "EXPIRED",
];
function csrf(): Record<string, string> {
  const token = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrf_token="))
    ?.split("=")[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}
async function json(response: Response) {
  const data: unknown = await response.json();
  if (!response.ok)
    throw new Error(
      typeof data === "object" && data && "error" in data
        ? String(data.error)
        : "درخواست ناموفق بود.",
    );
  return data;
}

export function AdminSubscriptionManagement() {
  const [items, setItems] = useState<Subscription[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [tenantId, setTenantId] = useState("");
  const [submittedTenant, setSubmittedTenant] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const limit = 20;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (submittedTenant) params.set("tenantId", submittedTenant);
      const result = (await fetch("/api/admin/subscriptions?" + params, {
        cache: "no-store",
      }).then(json)) as { subscriptions: Subscription[]; total: number };
      setItems(result.subscriptions);
      setTotal(result.total);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "دریافت اشتراک‌ها ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, submittedTenant]);
  useEffect(() => {
    void load();
  }, [load]);
  async function update(item: Subscription, status: Subscription["status"]) {
    if (saving) return;
    if (
      ["CANCELLED", "EXPIRED"].includes(status) &&
      !window.confirm(
        "این تغییر وضعیت دسترسی اشتراک را متأثر می‌کند. ادامه می‌دهید؟",
      )
    )
      return;
    setSaving(item._id);
    setError(null);
    setNotice(null);
    try {
      await fetch("/api/admin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...csrf() },
        body: JSON.stringify({ id: item._id, status }),
      }).then(json);
      setNotice("وضعیت اشتراک ذخیره شد.");
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "به‌روزرسانی اشتراک ناموفق بود.",
      );
    } finally {
      setSaving(null);
    }
  }
  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-app-muted">داده‌های واقعی API اشتراک‌ها</p>
        <h2 className="mt-1 text-2xl font-bold">اشتراک‌ها</h2>
      </header>
      {notice ? (
        <p
          role="status"
          className="rounded-app border border-emerald-200 bg-emerald-50 p-3 text-sm"
        >
          {notice}
        </p>
      ) : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSubmittedTenant(tenantId.trim());
        }}
        className="flex flex-wrap items-end gap-3 rounded-app border bg-white p-4"
      >
        <label className="min-w-64 flex-1 text-sm">
          فیلتر شناسهٔ tenant
          <input
            value={tenantId}
            onChange={(event) => setTenantId(event.target.value)}
            dir="ltr"
            className="mt-1 min-h-11 w-full rounded-app border px-3"
          />
        </label>
        <Button type="submit">اعمال فیلتر</Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setTenantId("");
            setSubmittedTenant("");
            setPage(1);
          }}
        >
          پاک‌کردن
        </Button>
      </form>
      <section className="overflow-hidden rounded-app border bg-white">
        {loading ? (
          <LoadingState label="در حال دریافت اشتراک‌ها…" />
        ) : items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[62rem] text-right text-sm">
                <thead className="bg-slate-50 text-app-muted">
                  <tr>
                    <th className="px-4 py-3">Tenant</th>
                    <th className="px-4 py-3">طرح</th>
                    <th className="px-4 py-3">مبلغ / دوره</th>
                    <th className="px-4 py-3">بازه</th>
                    <th className="px-4 py-3">وضعیت</th>
                    <th className="px-4 py-3">تغییر وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item._id}>
                      <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                        {item.tenantId}
                      </td>
                      <td className="px-4 py-3">{item.planId}</td>
                      <td className="px-4 py-3">
                        {formatCurrency(item.amount)} /{" "}
                        {item.billingCycle === "MONTHLY" ? "ماهانه" : "سالانه"}
                      </td>
                      <td className="px-4 py-3">
                        {formatJalaliDate(item.currentPeriodStart)} تا{" "}
                        {formatJalaliDate(item.currentPeriodEnd)}
                      </td>
                      <td className="px-4 py-3">{item.status}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={"وضعیت اشتراک " + item._id}
                          value={item.status}
                          disabled={saving === item._id}
                          onChange={(event) =>
                            void update(
                              item,
                              event.target.value as Subscription["status"],
                            )
                          }
                          className="min-h-10 rounded border px-2"
                        >
                          {statuses.map((status) => (
                            <option value={status} key={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                        {saving === item._id ? (
                          <span className="mr-2 text-xs">در حال ذخیره…</span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="flex items-center justify-between border-t p-4 text-sm">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                قبلی
              </Button>
              <span>
                {formatNumber(page)} از {formatNumber(pageCount)} ·{" "}
                {formatNumber(total)} رکورد
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= pageCount}
                onClick={() => setPage(page + 1)}
              >
                بعدی
              </Button>
            </footer>
          </>
        ) : (
          <EmptyState
            title="اشتراکی پیدا نشد"
            description="دادهٔ اشتراک واقعی با فیلتر انتخاب‌شده وجود ندارد."
          />
        )}
      </section>
    </section>
  );
}
