"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Building2,
  Globe,
  Layers,
  Calendar,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";

type Company = {
  id: string;
  display_name: string;
  slug: string;
  status: string;
  hostname: string | null;
  plan_code: string | null;
  subscription_status: string | null;
  current_period_ends_at: string | null;
};
type Plan = { id: string; code: string; display_name: string };

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ar = useLanguage().locale === "ar";
  const [company, setCompany] = useState<Company | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planId, setPlanId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cBody, pBody] = await Promise.all([
        providerGet<{ data: Company }>(`/api/v1/super/companies/${id}`),
        providerGet<{ data: Plan[] }>("/api/v1/super/plans").catch(() => ({
          data: [] as Plan[],
        })),
      ]);
      setCompany(cBody.data);
      setPlans(pBody.data);
    } catch {
      setError(ar ? "تعذر تحميل بيانات الشركة." : "Unable to load company details.");
    } finally {
      setLoading(false);
    }
  }, [ar, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function renewSubscription() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await providerSend(`/api/v1/super/companies/${id}/subscription/renew`, "POST", {});
      const ok = ar ? "تم تجديد فترة الاشتراك بنجاح." : "Subscription renewed successfully.";
      setMessage(ok);
      toast.success(ok);
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg = err.message || (ar ? "تعذر تجديد الاشتراك." : "Unable to renew subscription.");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function changePlan() {
    if (busy || !planId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await providerSend(`/api/v1/super/companies/${id}/subscription/change-plan`, "POST", {
        plan_id: planId,
      });
      const ok = ar
        ? "تم تغيير الخطة بنجاح مع الحفاظ الكامل على بيانات الشركة."
        : "Plan changed successfully without deleting tenant data.";
      setMessage(ok);
      toast.success(ok);
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg = err.message || (ar ? "تعذر تغيير الخطة." : "Unable to change the plan.");
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !company) {
    return (
      <div className="stat-card p-10 text-center text-sm text-slate-500">
        {ar ? "جارٍ تحميل ملف الشركة…" : "Loading company profile…"}
      </div>
    );
  }

  if (error && !company) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 font-medium"
      >
        {error}
      </div>
    );
  }

  if (!company) return null;

  const hostUrl = company.hostname ? `https://${company.hostname}` : null;

  return (
    <section className="space-y-6">
      {/* Top Navigation & Header */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <Link href="/dashboard/companies" className="btn-ghost btn-sm">
            {ar ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{ar ? "العودة لقائمة الشركات" : "Back to Companies"}</span>
          </Link>
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void load()}
            className="btn-outline btn-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{ar ? "تحديث" : "Refresh"}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg">
              {company.display_name.trim().charAt(0).toUpperCase() || "C"}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-slate-900">{company.display_name}</h1>
                <span
                  className={
                    company.status === "ACTIVE"
                      ? "badge badge-success"
                      : company.status === "SUSPENDED"
                        ? "badge badge-warning"
                        : "badge badge-neutral"
                  }
                >
                  {company.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5" dir="ltr">
                {company.hostname ?? company.slug}
              </p>
            </div>
          </div>

          {hostUrl && (
            <a
              href={hostUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{ar ? "فتح مساحة الشركة" : "Open Workspace"}</span>
            </a>
          )}
        </div>
      </div>

      {/* Banners */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span className="font-medium">{message}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="stat-card space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{ar ? "النطاق المعتمد" : "Canonical Host"}</span>
            <Globe className="w-4 h-4 text-blue-600" />
          </div>
          <p className="font-mono text-sm font-bold text-slate-900 truncate" dir="ltr">
            {company.hostname ?? company.slug}
          </p>
        </article>

        <article className="stat-card space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{ar ? "الباقة الحالية" : "Assigned Plan"}</span>
            <Layers className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-lg font-bold text-slate-900">
            {company.plan_code ?? (ar ? "غير مخصصة" : "Unassigned")}
          </p>
        </article>

        <article className="stat-card space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{ar ? "حالة الاشتراك" : "Subscription Status"}</span>
            <Building2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <span
              className={
                company.subscription_status === "ACTIVE"
                  ? "badge badge-success"
                  : "badge badge-neutral"
              }
            >
              {company.subscription_status ?? (ar ? "غير مفعل" : "Inactive")}
            </span>
          </div>
        </article>

        <article className="stat-card space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{ar ? "نهاية الفترة الحالية" : "Current Period Ends"}</span>
            <Calendar className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-sm font-bold text-slate-900">
            {company.current_period_ends_at
              ? new Date(company.current_period_ends_at).toLocaleDateString(
                  ar ? "ar-EG" : "en-US",
                )
              : ar
                ? "بلا تاريخ انتهاء"
                : "No end date"}
          </p>
        </article>
      </div>

      {/* Subscription Actions Card */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {ar ? "إدارة اشتراك وباقة الشركة" : "Subscription & Plan Actions"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {ar
              ? "جدّد الفترة الحالية أو انقل الشركة إلى باقة أخرى دون المساس ببياناتها."
              : "Renew the current subscription period or switch plans seamlessly without affecting company data."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2">
          <div className="md:col-span-6 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              {ar ? "اختر باقة بديلة لتغيير الخطة" : "Select Replacement Plan"}
            </label>
            <select
              className="input"
              value={planId}
              onChange={(event) => setPlanId(event.target.value)}
            >
              <option value="">
                {ar ? "اختر باقة من القائمة…" : "Choose a replacement plan…"}
              </option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.display_name} ({plan.code})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || planId === ""}
              className="btn-primary"
              onClick={() => void changePlan()}
            >
              {ar ? "تغيير الخطة" : "Change Plan"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn-accent"
              onClick={() => void renewSubscription()}
            >
              {ar ? "تجديد الاشتراك" : "Renew Subscription"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
