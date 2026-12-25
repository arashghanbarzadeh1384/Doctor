"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertCircle, Inbox, LoaderCircle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getUserFriendlyErrorMessage } from "@/lib/error-messages";
import { showErrorToast } from "@/lib/toasts";

export function LoadingState({
  label = "در حال دریافت اطلاعات…",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      className="flex min-h-40 items-center justify-center gap-3 rounded-app border border-app-border bg-white p-6 text-sm text-app-muted"
    >
      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="rounded-app border border-dashed border-slate-300 bg-white p-8 text-center">
      <Inbox className="mx-auto size-9 text-slate-400" aria-hidden="true" />
      <h2 className="mt-3 font-bold text-app-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-app-muted">
        {description}
      </p>
      {action ? (
        <Button className="mt-5" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}

export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  const safeMessage = getUserFriendlyErrorMessage(message);

  useEffect(() => {
    showErrorToast(message);
  }, [message]);

  return (
    <div
      role="alert"
      className="rounded-app border border-rose-200 bg-rose-50 p-5 text-rose-950"
    >
      <div className="flex gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <h2 className="font-bold">دریافت اطلاعات ناموفق بود</h2>
          <p className="mt-1 text-sm">{safeMessage}</p>
          {retry ? (
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={retry}
            >
              تلاش دوباره
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function PermissionDenied() {
  return (
    <div className="rounded-app border border-amber-200 bg-amber-50 p-6 text-amber-950">
      <ShieldAlert className="size-7" aria-hidden="true" />
      <h1 className="mt-3 text-lg font-bold">
        دسترسی شما به این بخش مجاز نیست
      </h1>
      <p className="mt-2 text-sm">
        اگر فکر می‌کنید این یک خطا است، با مدیر کلینیک تماس بگیرید.
      </p>
      <Link
        href="/login"
        className="mt-4 inline-block text-sm font-semibold underline"
      >
        ورود با حساب دیگر
      </Link>
    </div>
  );
}
