"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Layers,
  Users,
  TrendingUp,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  FolderOpen,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";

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
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[var(--primary)] flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {ar ? "كتالوج الباقات والخطط" : "Subscription Plans Catalog"}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {ar
                ? "استعراض باقات التسعير المعتمدة والحدود التشغيلية المطبقة على الشركات."
                : "Inspect active pricing tiers and server-enforced operational plan quotas."}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void load()}
          className="btn-outline"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>{ar ? "تحديث" : "Refresh"}</span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {/* Plans Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="stat-card animate-pulse space-y-4">
              <div className="h-6 w-32 rounded bg-slate-200" />
              <div className="h-9 w-28 rounded bg-slate-200" />
              <div className="h-20 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="stat-card p-12 text-center space-y-2">
          <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="font-semibold text-slate-700">
            {ar ? "لا توجد باقات مسجلة بعد" : "No subscription plans configured yet"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((plan) => {
            const isActive = plan.status === "ACTIVE";
            const monthly = (plan.price_monthly_minor / 100).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            });
            return (
              <article key={plan.id} className="stat-card flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{plan.display_name}</h2>
                      <p className="text-xs font-mono text-slate-400 uppercase mt-0.5">
                        {plan.code}
                      </p>
                    </div>
                    <span className={isActive ? "badge badge-success" : "badge badge-neutral"}>
                      {isActive ? (ar ? "مفعّلة" : "Active") : plan.status}
                    </span>
                  </div>

                  <div className="py-3 border-y border-slate-100">
                    <div className="flex items-baseline gap-1.5" dir="ltr">
                      <span className="text-3xl font-bold text-[var(--primary)]">{monthly}</span>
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
                      <strong className="font-mono text-slate-900">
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
                      <strong className="font-mono text-slate-900">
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
                          <strong className="font-mono text-slate-800">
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
