"use client";

import { useEffect, useState } from "react";
import { formatCurrency, formatJalaliDate } from "@/lib/format";
import { ErrorState, LoadingState } from "@/components/ui/states";

type MetricKey = "arr" | "mrr" | "churnPct";
export function AdminMetricPage({
  title,
  endpoint,
  metrics,
}: {
  title: string;
  endpoint: string;
  metrics: Array<{ key: MetricKey; label: string; currency?: boolean }>;
}) {
  const [data, setData] = useState<Record<string, number | string> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void fetch(endpoint, { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (!response.ok)
          throw new Error(
            typeof payload === "object" && payload && "error" in payload
              ? String(payload.error)
              : "دریافت شاخص ناموفق بود.",
          );
        if (active) setData(payload as Record<string, number | string>);
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "دریافت شاخص ناموفق بود.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint]);
  if (loading) return <LoadingState label={"در حال دریافت " + title + "…"} />;
  if (error || !data)
    return (
      <ErrorState
        message={error || "داده‌ای دریافت نشد."}
        retry={() => window.location.reload()}
      />
    );
  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm text-app-muted">
          بر پایهٔ دادهٔ اشتراک‌های ثبت‌شده
        </p>
        <h2 className="mt-1 text-2xl font-bold">{title}</h2>
        {typeof data.asOf === "string" ? (
          <p className="mt-2 text-xs text-app-muted">
            به‌روزرسانی:{" "}
            {formatJalaliDate(data.asOf, {
              year: "numeric",
              month: "long",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        ) : null}
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {metrics.map((metric) => (
          <article
            key={metric.key}
            className="rounded-app border border-app-border bg-white p-5 shadow-app"
          >
            <p className="text-sm text-app-muted">{metric.label}</p>
            <p className="mt-2 text-3xl font-bold">
              {metric.currency
                ? formatCurrency(Number(data[metric.key] || 0))
                : new Intl.NumberFormat("fa-IR", {
                    maximumFractionDigits: 2,
                  }).format(Number(data[metric.key] || 0)) + "٪"}
            </p>
          </article>
        ))}
      </div>
      <p className="text-xs text-app-muted">
        این صفحه فقط مقادیر برگشتی API را نمایش می‌دهد؛ شاخص‌های زمانی/API فعلی
        محدودیت محاسباتی دارند.
      </p>
    </section>
  );
}
