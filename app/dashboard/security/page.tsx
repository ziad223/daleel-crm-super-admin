"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function SecurityPage() {
  const ar = useLanguage().locale === "ar";
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{ar ? "أمان الحساب" : "Account security"}</h1>
      <p>{ar ? "إدارة المصادقة المتعددة العوامل من الصفحة المربوطة بالحساب." : "Manage multi-factor authentication from the connected account page."}</p>
      <Link className="btn-accent inline-block" href="/dashboard/security/mfa">{ar ? "إعدادات MFA" : "MFA settings"}</Link>
    </section>
  );
}
