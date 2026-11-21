"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";

type Summary = { companies_by_status: Record<string, number> | null; plans: number | null; pending_approvals: number | null };

export default function SuperAdminDashboard() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    providerGet<{ data: Summary }>("/api/v1/super/dashboard")
      .then((body) => setData(body.data))
      .catch(() => setError(ar ? "تعذر تحميل المؤشرات." : "Unable to load the indicators."));
  }, [ar]);

  const companies = data?.companies_by_status;
  const cards = data ? [
    [ar ? "شركات نشطة" : "Active companies", companies ? String(companies.ACTIVE ?? 0) : "—"],
    [ar ? "معلّقة" : "Suspended", companies ? String(companies.SUSPENDED ?? 0) : "—"],
    [ar ? "مؤرشفة" : "Archived", companies ? String(companies.ARCHIVED ?? 0) : "—"],
    [ar ? "الخطط" : "Plans", data.plans === null ? "—" : String(data.plans)],
    [ar ? "موافقات معلّقة" : "Pending approvals", data.pending_approvals === null ? "—" : String(data.pending_approvals)],
  ] : [];

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">{ar ? "لوحة المزوّد" : "Provider dashboard"}</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map(([label, value]) => <article key={label} className="stat-card"><p className="text-sm text-slate-500">{label}</p><p className="text-2xl font-bold">{value}</p></article>)}
      </div>
    </section>
  );
}
