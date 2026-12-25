import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { Suspense } from "react";

export default function ResetPasswordPage() {
  return <Suspense fallback={<p className="rounded-app border border-app-border bg-white p-5 text-sm text-app-muted">در حال آماده‌سازی فرم بازنشانی…</p>}><ResetPasswordForm /></Suspense>;
}
