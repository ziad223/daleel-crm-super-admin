"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";

type Company = { id: string; display_name: string; slug: string; status: string; hostname: string | null; plan_code: string | null; subscription_status: string | null; current_period_ends_at: string | null };

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ar = useLanguage().locale === "ar";
  const [company, setCompany] = useState<Company | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    providerGet<{ data: Company }>(`/api/v1/super/companies/${id}`)
      .then((body) => setCompany(body.data))
      .catch(() => setError(ar ? "تعذر تحميل الشركة." : "Unable to load the company."));
  }, [ar, id]);

  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!company) return <p>{ar ? "جار التحميل…" : "Loading…"}</p>;
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">{company.display_name}</h1>
      <p>{ar ? "النطاق" : "Host"}: {company.hostname ?? company.slug}</p>
      <p>{ar ? "الحالة" : "Status"}: {company.status}</p>
      <p>{ar ? "الخطة" : "Plan"}: {company.plan_code ?? "—"}</p>
      <p>{ar ? "الاشتراك" : "Subscription"}: {company.subscription_status ?? "—"}</p>
      <p>{ar ? "نهاية الفترة" : "Period ends"}: {company.current_period_ends_at ?? "—"}</p>
    </section>
  );
}
