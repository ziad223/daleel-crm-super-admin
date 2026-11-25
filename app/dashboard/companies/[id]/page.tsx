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
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";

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
  const BackIcon = ar ? ArrowRight : ArrowLeft;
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
      <div className="space-y-6">
        <div className="h-32 rounded-2xl border border-slate-100 bg-white animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="stat-card h-28 animate-pulse" />
          ))}
        </div>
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
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          breadcrumb={
            <Link href="/dashboard/companies" className="inline-flex items-center gap-1.5 hover:text-[var(--primary)]">
              <BackIcon className="w-3.5 h-3.5" />
              <span>{ar ? "العودة لقائمة الشركات" : "Back to Companies"}</span>
            </Link>
          }
          icon={<Building2 className="h-5 w-5" />}
          title={company.display_name}
          badge={<StatusBadge status={company.status} dot />}
          subtitle={
            <span dir="ltr" className="font-mono text-xs">
              {company.hostname ?? company.slug}
            </span>
          }
          actions={
            <>
              <button
                type="button"
                disabled={loading || busy}
                onClick={() => void load()}
                className="btn-outline"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                <span>{ar ? "تحديث" : "Refresh"}</span>
              </button>
              {hostUrl && (
                <a
                  href={hostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{ar ? "فتح مساحة الشركة" : "Open Workspace"}</span>
                </a>
              )}
            </>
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

      {message && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span className="font-medium">{message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={ar ? "النطاق المعتمد" : "Canonical Host"}
          value={
            <span dir="ltr" className="font-mono text-sm block truncate">
              {company.hostname ?? company.slug}
            </span>
          }
          tone="primary"
          icon={<Globe className="w-5 h-5" />}
        />

        <StatCard
          label={ar ? "الباقة الحالية" : "Assigned Plan"}
          value={company.plan_code ?? (ar ? "غير مخصصة" : "Unassigned")}
          tone="emerald"
          icon={<Layers className="w-5 h-5" />}
        />

        <StatCard
          label={ar ? "حالة الاشتراك" : "Subscription Status"}
          value={company.subscription_status ?? (ar ? "غير مفعل" : "Inactive")}
          tone="violet"
          icon={<Building2 className="w-5 h-5" />}
          badge={<StatusBadge status={company.subscription_status} dot />}
        />

        <StatCard
          label={ar ? "نهاية الفترة الحالية" : "Current Period Ends"}
          value={
            company.current_period_ends_at
              ? new Date(company.current_period_ends_at).toLocaleDateString(
                  ar ? "ar-EG" : "en-US",
                )
              : ar
                ? "بلا تاريخ انتهاء"
                : "No end date"
          }
          tone="amber"
          icon={<Calendar className="w-5 h-5" />}
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4 text-start">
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
          <div className="md:col-span-6">
            <FormField
              label={ar ? "اختر باقة بديلة لتغيير الخطة" : "Select Replacement Plan"}
              htmlFor="company-replacement-plan"
            >
              <select
                id="company-replacement-plan"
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
            </FormField>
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
              className="btn-outline"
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
