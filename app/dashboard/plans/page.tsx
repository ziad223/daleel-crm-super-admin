"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";

type Plan = { id: string; code: string; display_name: string; status: string; currency: string; price_monthly_minor: number; limits: Record<string, number | null> };

export default function PlansPage() {
  const ar = useLanguage().locale === "ar";
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    providerGet<{ data: Plan[] }>("/api/v1/super/plans").then((body) => setPlans(body.data)).catch(() => setError(ar ? "تعذر تحميل الخطط." : "Unable to load plans."));
  }, [ar]);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{ar ? "الخطط" : "Plans"}</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {plans.map((plan) => (
        <article key={plan.id} className="stat-card">
          <h2 className="font-bold">{plan.display_name} ({plan.code})</h2>
          <p>{plan.status} · {(plan.price_monthly_minor / 100).toFixed(2)} {plan.currency}</p>
          <p className="text-sm">max_users: {String(plan.limits.max_users ?? "—")} · max_leads_per_month: {String(plan.limits.max_leads_per_month ?? "—")}</p>
        </article>
      ))}
    </section>
  );
}
