"use client";

import { useTenant } from "@/lib/tenant-context";
import { LoadingState, PermissionDenied } from "@/components/ui/states";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { userRole, isLoading } = useTenant();
  if (isLoading)
    return <LoadingState label="در حال بررسی دسترسی مدیر سامانه…" />;
  if (userRole !== "SUPER_ADMIN") {
    if (!userRole) {
      return (
        <main className="mx-auto max-w-xl p-6">
          <section className="rounded-app border border-app-border bg-white p-6 text-center shadow-app">
            <h1 className="text-xl font-bold">ورود مدیر سامانه لازم است</h1>
            <p className="mt-2 text-sm text-app-muted">
              برای مدیریت کلینیک‌ها با حساب سوپرادمین وارد شوید.
            </p>
            <a
              href="/admin/login"
              className="mt-5 inline-flex min-h-11 items-center rounded-app bg-app-primary px-4 text-sm font-medium text-white"
            >
              رفتن به ورود سوپرادمین
            </a>
          </section>
        </main>
      );
    }
    return <PermissionDenied />;
  }
  return <>{children}</>;
}
