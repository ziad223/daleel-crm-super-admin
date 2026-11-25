"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Layers,
  Users,
  TrendingUp,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

type Plan = {
  id: string;
  code: string;
  display_name: string;
  status: string;
  currency: string;
  price_monthly_minor: number;
  limits: Record<string, number | null>;
};

export default function PlansPage() {
  const ar = useLanguage().locale === "ar";
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await providerGet<{ data: Plan[] }>("/api/v1/super/plans");
      setPlans(body.data);
    } catch {
      setError(ar ? "تعذر تحميل باقات المنصة." : "Unable to load subscription plans.");
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          icon={<Layers className="h-5 w-5" />}
          title={ar ? "كتالوج الباقات والخطط" : "Subscription Plans Catalog"}
          subtitle={
            ar
              ? "استعراض باقات التسعير المعتمدة والحدود التشغيلية المطبقة على الشركات."
              : "Inspect active pricing tiers and server-enforced operational plan quotas."
          }
          actions={
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="btn-outline"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>{ar ? "تحديث" : "Refresh"}</span>
            </button>
          }
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="stat-card animate-pulse space-y-4">
              <div className="h-6 w-32 rounded bg-slate-200" />
              <div className="h-9 w-28 rounded bg-slate-200" />
              <div className="h-20 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="stat-card">
          <EmptyState
            title={ar ? "لا توجد باقات مسجلة بعد" : "No subscription plans configured yet"}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isActive = plan.status === "ACTIVE";
            const monthly = (plan.price_monthly_minor / 100).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            });
            return (
              <article key={plan.id} className="stat-card flex flex-col justify-between space-y-5 text-start">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{plan.display_name}</h2>
                      <p className="text-xs font-mono text-slate-400 uppercase mt-0.5">
                        {plan.code}
                      </p>
                    </div>
                    <StatusBadge
                      status={plan.status}
                      label={isActive ? (ar ? "مفعّلة" : "Active") : plan.status}
                      dot
                    />
                  </div>

                  <div className="py-3 border-y border-slate-100">
                    <div className="flex items-baseline gap-1.5" dir="ltr">
                      <span className="text-3xl font-bold text-[var(--primary)] tabular-nums">
                        {monthly}
                      </span>
                      <span className="text-sm font-semibold text-slate-500">
                        {plan.currency} / mo
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-700">
                    <li className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-slate-600">
                        <Users className="w-4 h-4 text-emerald-600" />
                        {ar ? "الحد الأقصى للمستخدمين" : "Max Team Users"}
                      </span>
                      <strong className="font-mono text-slate-900 tabular-nums">
                        {plan.limits.max_users === null || plan.limits.max_users === undefined
                          ? ar
                            ? "غير محدود"
                            : "Unlimited"
                          : String(plan.limits.max_users)}
                      </strong>
                    </li>

                    <li className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-slate-600">
                        <TrendingUp className="w-4 h-4 text-blue-600" />
                        {ar ? "العملاء المحتملون شهريًا" : "Monthly Leads"}
                      </span>
                      <strong className="font-mono text-slate-900 tabular-nums">
                        {plan.limits.max_leads_per_month === null ||
                        plan.limits.max_leads_per_month === undefined
                          ? ar
                            ? "غير محدود"
                            : "Unlimited"
                          : String(plan.limits.max_leads_per_month)}
                      </strong>
                    </li>

                    {Object.entries(plan.limits)
                      .filter(([k]) => k !== "max_users" && k !== "max_leads_per_month")
                      .map(([k, v]) => (
                        <li key={k} className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-slate-500 font-mono">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            {k}
                          </span>
                          <strong className="font-mono text-slate-800 tabular-nums">
                            {v === null ? (ar ? "غير محدود" : "Unlimited") : String(v)}
                          </strong>
                        </li>
                      ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
