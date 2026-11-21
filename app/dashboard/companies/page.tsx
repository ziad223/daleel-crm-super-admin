"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useData } from "@/lib/context/DataContext";
import { providerGet } from "@/lib/provider-api";
import CompanyRowActions from "@/components/companies/CompanyRowActions";

type Company = { id: string; display_name: string; slug: string; status: string; hostname: string | null; plan_code: string | null; subscription_status: string | null };

export default function CompaniesPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const { setShowAddCompanyModal } = useData();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(() => {
    providerGet<{ data: Company[] }>("/api/v1/super/companies")
      .then((body) => setCompanies(body.data))
      .catch(() => setError(ar ? "تعذر تحميل الشركات." : "Unable to load companies."));
  }, [ar]);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener("daleel-companies-refresh", refresh);
    return () => window.removeEventListener("daleel-companies-refresh", refresh);
  }, [load]);

  const visible = companies.filter((company) => `${company.display_name} ${company.slug} ${company.hostname ?? ""}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{ar ? "الشركات" : "Companies"}</h1>
        <button type="button" className="btn-accent" onClick={() => setShowAddCompanyModal(true)}>{ar ? "إنشاء شركة" : "Create company"}</button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <input className="input max-w-sm" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ar ? "بحث" : "Search"} />
      <div className="overflow-x-auto rounded border bg-white">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-start"><th className="p-3">{ar ? "الاسم" : "Name"}</th><th className="p-3">{ar ? "النطاق" : "Host"}</th><th className="p-3">{ar ? "الحالة" : "Status"}</th><th className="p-3">{ar ? "الخطة" : "Plan"}</th><th /></tr></thead>
          <tbody>
            {visible.map((company) => (
              <tr key={company.id} className="border-b">
                <td className="p-3"><Link href={`/dashboard/companies/${company.id}`}>{company.display_name}</Link></td>
                <td className="p-3" dir="ltr">{company.hostname ?? company.slug}</td>
                <td className="p-3">{company.status}</td>
                <td className="p-3">{company.plan_code ?? "—"} / {company.subscription_status ?? "—"}</td>
                <td className="p-3"><CompanyRowActions company={company} isAr={ar} onChanged={load} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
