import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { DataProvider } from "@/lib/context/DataContext";
import { Toaster } from "sonner";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "نضيد CRM — لوحة إدارة المنصة | NadheedCRM",
  description:
    "نضيد CRM — لوحة إدارة المنصة والتحكم المركزي في الشركات والاشتراكات والأمان | NadheedCRM Platform Control Plane & Super Admin Console",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans antialiased">
        <LanguageProvider>
          <DataProvider>
            {children}
          </DataProvider>
          <Toaster position="top-center" richColors closeButton />
        </LanguageProvider>
      </body>
    </html>
  );
}
