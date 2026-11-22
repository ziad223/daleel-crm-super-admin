"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend } from "@/lib/provider-api";

type Company = { id: string; display_name: string; slug: string; status: string; hostname: string | null; plan_code: string | null; subscription_status: string | null; current_period_ends_at: string | null };
type Plan = { id: string; code: string; display_name: string };

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ar = useLanguage().locale === "ar";
  const [company, setCompany] = useState<Company | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planId, setPlanId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function load() {
    providerGet<{ data: Company }>(`/api/v1/super/companies/${id}`)
      .then((body) => setCompany(body.data))
      .catch(() => setError(ar ? "تعذر تحميل الشركة." : "Unable to load the company."));
    providerGet<{ data: Plan[] }>("/api/v1/super/plans")
      .then((body) => setPlans(body.data))
      .catch(() => undefined);
  }

  useEffect(load, [ar, id]);

  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!company) return <p>{ar ? "جار التحميل…" : "Loading…"}</p>;
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">{company.display_name}</h1>
      {message && <p role="status">{message}</p>}
      <p>{ar ? "النطاق" : "Host"}: {company.hostname ?? company.slug}</p>
      <p>{ar ? "الحالة" : "Status"}: {company.status}</p>
      <p>{ar ? "الخطة" : "Plan"}: {company.plan_code ?? "—"}</p>
      <p>{ar ? "حالة الاشتراك" : "Subscription status"}: {company.subscription_status ?? "—"}</p>
      <p>{ar ? "نهاية الفترة" : "Period ends"}: {company.current_period_ends_at ?? (ar ? "بلا تاريخ" : "No end date")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <select className="input" value={planId} onChange={(event) => setPlanId(event.target.value)}>
          <option value="">{ar ? "خطة بديلة" : "Replacement plan"}</option>
          {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.display_name}</option>)}
        </select>
        <button type="button" className="btn-outline" onClick={() => void providerSend(`/api/v1/super/companies/${id}/subscription/renew`, "POST", {}).then(() => { setMessage(ar ? "تم التجديد." : "Renewed."); load(); }).catch(() => setMessage(ar ? "تعذر التجديد." : "Unable to renew."))}>{ar ? "تجديد" : "Renew"}</button>
        <button type="button" className="btn-outline" disabled={planId === ""} onClick={() => void providerSend(`/api/v1/super/companies/${id}/subscription/change-plan`, "POST", { plan_id: planId }).then(() => { setMessage(ar ? "تغيّرت الخطة دون حذف البيانات." : "Plan changed without deleting data."); load(); }).catch(() => setMessage(ar ? "تعذر تغيير الخطة." : "Unable to change the plan."))}>{ar ? "تغيير الخطة" : "Change plan"}</button>
      </div>
    </section>
  );
}
