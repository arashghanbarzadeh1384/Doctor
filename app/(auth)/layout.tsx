import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
 return <main className="min-h-screen bg-app-background px-4 py-8 sm:py-14" dir="rtl"><div className="mx-auto w-full max-w-md"><Link href="/" className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-app-primary">مدیکا پزشک <span className="text-app-muted">/ بازگشت به سایت</span></Link>{children}</div></main>;
}
