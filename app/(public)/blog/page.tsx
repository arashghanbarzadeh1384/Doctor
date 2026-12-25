import Link from "next/link";
import { BookOpenText, ArrowLeft } from "lucide-react";

export default function BlogPage() {
  return (
    <div className="bg-app-background">
      <section className="border-b border-app-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <p className="text-sm font-semibold text-app-primary">
            دانش و تجربهٔ مراقبت
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            یادداشت‌های مدیکا کلینیک
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-app-muted">
            راهنماها و مقاله‌های کاربردی دربارهٔ مدیریت مطب، تجربهٔ بیمار و
            استفاده از ابزارهای سلامت دیجیتال.
          </p>
        </div>
      </section>
      <section
        className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20"
        aria-labelledby="blog-empty-title"
      >
        <div className="mx-auto max-w-2xl rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <BookOpenText
            className="mx-auto size-10 text-app-primary"
            aria-hidden="true"
          />
          <h2
            id="blog-empty-title"
            className="mt-4 text-xl font-bold text-slate-950"
          >
            هنوز مقاله‌ای منتشر نشده است
          </h2>
          <p className="mt-2 text-sm leading-7 text-app-muted">
            محتوای این بخش پس از انتشار نوشته‌های تأییدشده نمایش داده می‌شود.
            برای آشنایی با امکانات فعلی محصول، صفحهٔ قابلیت‌ها را ببینید.
          </p>
          <Link
            href="/features"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-app bg-app-primary px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b4a5a]"
          >
            مشاهدهٔ قابلیت‌ها{" "}
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
