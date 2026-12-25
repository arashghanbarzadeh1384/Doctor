import type { Metadata } from "next";
import "react-toastify/dist/ReactToastify.css";
import "./globals.css";
import { AppProviders } from "@/providers/app-providers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "مدیکا پزشک | مدیریت یکپارچهٔ مطب",
  description:
    "مدیریت پروندهٔ بیمار، نوبت، اطلاعات بالینی و عملیات مطب در محیطی فارسی و نقش‌محور.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
