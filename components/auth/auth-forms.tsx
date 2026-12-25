"use client";

import Link from "next/link";
import type { Route } from "next";
import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSafeErrorState } from "@/components/ui/use-safe-error-state";
import { getUserFriendlyErrorMessage } from "@/lib/error-messages";

function errorText(payload: unknown) {
  return getUserFriendlyErrorMessage(payload);
}

function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-app-border bg-white p-6 shadow-app-md sm:p-8">
      <div className="mb-7">
        <div className="mb-4 inline-flex rounded-app bg-teal-50 p-3 text-app-primary">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-app-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-app-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

function Message({
  error,
  success,
}: {
  error?: string | null;
  success?: string | null;
}) {
  if (error)
    return (
      <p
        role="alert"
        className="mb-4 rounded-app border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
      >
        {error}
      </p>
    );
  if (success)
    return (
      <p
        role="status"
        className="mb-4 rounded-app border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
      >
        {success}
      </p>
    );
  return null;
}

function TextField({
  label,
  name,
  type = "text",
  value,
  onChange,
  required = true,
  autoComplete,
  helper,
  minLength,
  maxLength,
  error,
}: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  autoComplete?: string;
  helper?: string;
  minLength?: number;
  maxLength?: number;
  error?: string | null;
}) {
  const fieldId = `${name}-field`;
  const helperId = helper ? `${fieldId}-help` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  return (
    <div className="block text-sm font-medium text-slate-700">
      <label htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        name={name}
        type={type}
        value={value}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [helperId, errorId].filter(Boolean).join(" ") || undefined
        }
        className={`mt-1.5 min-h-11 w-full rounded-app border bg-white px-3 text-slate-950 transition focus:border-app-primary ${error ? "border-rose-500" : "border-slate-300"}`}
      />
      {helper ? (
        <span
          id={helperId}
          className="mt-1.5 block text-xs font-normal text-app-muted"
        >
          {helper}
        </span>
      ) : null}
      {error ? (
        <span
          id={errorId}
          className="mt-1.5 block text-xs font-medium text-rose-800"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}

function PasswordField({
  value,
  onChange,
  label = "رمز عبور",
  helper,
  autoComplete = "current-password",
  error,
  name = "password",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  helper?: string;
  autoComplete?: string;
  error?: string | null;
  name?: string;
}) {
  const [visible, setVisible] = useState(false);
  const fieldId = `${name}-field`;
  const helperId = helper ? `${fieldId}-help` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  return (
    <div className="block text-sm font-medium text-slate-700">
      <label htmlFor={fieldId}>{label}</label>
      <span className="relative mt-1.5 block">
        <input
          id={fieldId}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          required
          minLength={8}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [helperId, errorId].filter(Boolean).join(" ") || undefined
          }
          className={`min-h-11 w-full rounded-app border bg-white py-2 pr-3 pl-11 text-slate-950 transition focus:border-app-primary ${error ? "border-rose-500" : "border-slate-300"}`}
        />
        <button
          type="button"
          aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
          onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 left-0 flex w-11 items-center justify-center text-slate-500"
        >
          {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </span>
      {helper ? (
        <span
          id={helperId}
          className="mt-1.5 block text-xs font-normal text-app-muted"
        >
          {helper}
        </span>
      ) : null}
      {error ? (
        <span
          id={errorId}
          className="mt-1.5 block text-xs font-medium text-rose-800"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tenantSlug, setTenantSlug] = useState("");
  const [loading, setLoading] = useState(false);
const [error, setError] = useSafeErrorState();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("email", email);
      form.set("password", password);
      form.set("tenantSlug", tenantSlug);
      const response = await fetch("/api/auth/login", {
        method: "POST",
        body: form,
      });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(payload));
      router.replace("/dashboard" as Route);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ورود ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthCard
      title="ورود به حساب کاربری"
      description="برای ادامه، شناسهٔ فضای کاری مطب و اطلاعات حساب خود را وارد کنید."
    >
      <form className="space-y-4" method="post" onSubmit={submit}>
        <TextField
          label="شناسهٔ مطب"
          name="tenantSlug"
          value={tenantSlug}
          onChange={setTenantSlug}
          autoComplete="organization"
          helper="شناسه‌ای که هنگام ساخت فضای کاری پزشک انتخاب کردید."
        />
        <TextField
          label="ایمیل"
          name="email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
        />
        <PasswordField value={password} onChange={setPassword} />
        <Message error={error} />
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "در حال ورود…" : "ورود امن"}
        </Button>
      </form>
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
        <Link href="/forgot-password" className="text-app-primary underline">
          رمز عبور را فراموش کرده‌اید؟
        </Link>
        <Link href="/register" className="text-app-primary underline">
          ساخت فضای کاری پزشک
        </Link>
      </div>
    </AuthCard>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    tenantSlug: "",
  });
  const [loading, setLoading] = useState(false);
const [error, setError] = useSafeErrorState();
  const [confirmPasswordError, setConfirmPasswordError] = useState<
    string | null
  >(null);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.password !== form.confirmPassword) {
      setConfirmPasswordError("رمز عبور و تکرار آن یکسان نیستند.");
      setError("تکرار رمز عبور با رمز واردشده یکسان نیست.");
      return;
    }
    setConfirmPasswordError(null);
    setLoading(true);
    setError(null);
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (key !== "confirmPassword") body.set(key, value);
      });
      const response = await fetch("/api/auth/register", {
        method: "POST",
        body,
      });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(payload));
      router.replace("/dashboard" as Route);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ثبت‌نام ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthCard
      title="ساخت فضای کاری پزشک"
      description="حساب پزشک و فضای کاری اختصاصی مطب شما در یک مرحله ساخته می‌شود."
    >
      <form className="space-y-4" method="post" onSubmit={submit}>
        <TextField
          label="نام و نام خانوادگی"
          name="name"
          value={form.name}
          onChange={set("name")}
          autoComplete="name"
          maxLength={120}
        />
        <TextField
          label="ایمیل"
          name="email"
          type="email"
          value={form.email}
          onChange={set("email")}
          autoComplete="email"
          maxLength={254}
        />
        <TextField
          label="شماره تماس"
          name="phone"
          type="tel"
          value={form.phone}
          onChange={set("phone")}
          autoComplete="tel"
          maxLength={30}
        />
        <TextField
          label="شناسهٔ مطب"
          name="tenantSlug"
          value={form.tenantSlug}
          onChange={set("tenantSlug")}
          helper="حروف انگلیسی، عدد و خط تیره استفاده کنید؛ این شناسه برای ورود لازم است."
        />
        <PasswordField
          value={form.password}
          onChange={set("password")}
          autoComplete="new-password"
          helper="حداقل ۸ کاراکتر انتخاب کنید."
        />
        <TextField
          label="تکرار رمز عبور"
          name="confirmPassword"
          type="password"
          value={form.confirmPassword}
          onChange={(value) => {
            setForm((current) => ({ ...current, confirmPassword: value }));
            setConfirmPasswordError(null);
          }}
          autoComplete="new-password"
          minLength={8}
          error={confirmPasswordError}
        />
        <Message error={error} />
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "در حال ساخت حساب…" : "ساخت حساب پزشک"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-app-muted">
        حساب دارید؟{" "}
        <Link href="/login" className="font-medium text-app-primary underline">
          وارد شوید
        </Link>
      </p>
    </AuthCard>
  );
}

export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [tenantSlug, setTenantSlug] = useState("");
  const [loading, setLoading] = useState(false);
const [error, setError] = useSafeErrorState();
  const [success, setSuccess] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const body = new FormData();
      body.set("identifier", identifier);
      body.set("tenantSlug", tenantSlug);
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        body,
      });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(payload));
      setSuccess(
        "اگر حسابی با این مشخصات وجود داشته باشد، کد بازنشانی به شمارهٔ ثبت‌شده ارسال می‌شود.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "درخواست بازنشانی ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthCard
      title="بازیابی رمز عبور"
      description="شناسهٔ مطب و ایمیل یا شمارهٔ تماس حساب خود را وارد کنید."
    >
      <form className="space-y-4" method="post" onSubmit={submit}>
        <TextField
          label="شناسهٔ مطب"
          name="tenantSlug"
          value={tenantSlug}
          onChange={setTenantSlug}
        />
        <TextField
          label="ایمیل یا شماره تماس"
          name="identifier"
          value={identifier}
          onChange={setIdentifier}
          autoComplete="username"
        />
        <Message error={error} success={success} />
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "در حال ارسال…" : "ارسال درخواست بازیابی"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="text-app-primary underline">
          بازگشت به ورود
        </Link>
      </p>
    </AuthCard>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
const [error, setError] = useSafeErrorState();
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<
    string | null
  >(null);
  useEffect(() => {
    if (params.has("token")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [params]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setConfirmPasswordError("رمز عبور و تکرار آن یکسان نیستند.");
      setError("تکرار رمز عبور با رمز واردشده یکسان نیست.");
      return;
    }
    setConfirmPasswordError(null);
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const body = new FormData();
      body.set("token", token);
      body.set("password", password);
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        body,
      });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error(errorText(payload));
      setSuccess("رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید وارد شوید.");
      window.setTimeout(() => router.replace("/login"), 1000);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "بازنشانی رمز عبور ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthCard
      title="انتخاب رمز عبور جدید"
      description="کد بازنشانی را وارد و رمز عبور جدیدی برای حساب خود انتخاب کنید."
    >
      <form className="space-y-4" method="post" onSubmit={submit}>
        <TextField
          label="کد بازنشانی"
          name="token"
          value={token}
          onChange={setToken}
        />
        <PasswordField
          value={password}
          onChange={setPassword}
          label="رمز عبور جدید"
          autoComplete="new-password"
          helper="حداقل ۸ کاراکتر انتخاب کنید."
        />
        <TextField
          label="تکرار رمز عبور جدید"
          name="confirmPassword"
          type="password"
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value);
            setConfirmPasswordError(null);
          }}
          minLength={8}
          autoComplete="new-password"
          error={confirmPasswordError}
        />
        <Message error={error} success={success} />
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "در حال ذخیره…" : "تغییر رمز عبور"}
        </Button>
      </form>
    </AuthCard>
  );
}
