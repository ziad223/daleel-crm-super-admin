"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Sliders,
  ExternalLink,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatDate } from "@/lib/format";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { CapabilityAction } from "@/components/auth/CapabilityGuard";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";

type Company = {
  id: string;
  display_name: string;
  plan_code: string | null;
  subscription_status: string | null;
  current_period_ends_at: string | null;
};
type Plan = { id: string; code: string; display_name: string };

export default function SubscriptionsPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [plansLoaded, setPlansLoaded] = useState(false);
  const [plansError, setPlansError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    tenant: "",
    plan_id: "",
    billing_cycle: "MONTHLY",
    key: "max_users",
    value: "",
    reason: "",
  });

  const [errorMsg, setErrorMsg] = useState("");
  const [modalError, setModalError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    setPlansLoaded(false);
    setPlansError(false);
    const [companyResult, planResult] = await Promise.allSettled([
      providerGet<{ data: Company[] }>("/api/v1/super/companies"),
      providerGet<{ data: Plan[] }>("/api/v1/super/plans"),
    ]);
    if (companyResult.status === "fulfilled") {
      setCompanies(companyResult.value.data);
      setForm(current => companyResult.value.data.some(company => company.id === current.tenant)
        ? current : { ...current, tenant: "" });
    } else {
      setCompanies([]);
      setForm(current => ({ ...current, tenant: "" }));
      setErrorMsg(
        ar ? "تعذر تحميل بيانات الاشتراكات." : "Unable to load subscriptions.",
      );
    }
    if (planResult.status === "fulfilled" && Array.isArray(planResult.value.data)) {
      setPlans(planResult.value.data);
      setForm(current => planResult.value.data.some(plan => plan.id === current.plan_id)
        ? current : { ...current, plan_id: "" });
      setPlansLoaded(true);
    } else {
      setPlans([]);
      setForm(current => ({ ...current, plan_id: "" }));
      setPlansError(true);
    }
    setLoading(false);
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  function openAssignModal(preselectTenantId?: string) {
    setModalError("");
    setSuccessMsg("");
    if (preselectTenantId) {
      setForm((current) => ({ ...current, tenant: preselectTenantId }));
    }
    setModalOpen(true);
  }

  async function assign(event: FormEvent) {
    event.preventDefault();
    if (busy || !plansLoaded || !form.tenant || !form.plan_id) return;
    setBusy(true);
    setModalError("");
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await providerSend(`/api/v1/super/companies/${form.tenant}/subscription`, "POST", {
        plan_id: form.plan_id,
        billing_cycle: form.billing_cycle,
      });
      if (form.value !== "" && form.reason.trim()) {
        await providerSend(
          `/api/v1/super/companies/${form.tenant}/limit-overrides`,
          "PUT",
          {
            key: form.key,
            value: Number(form.value),
            reason: form.reason.trim(),
          },
        );
      }
      const ok = ar
        ? "تم حفظ وتفعيل اشتراك الشركة بنجاح."
        : "Company subscription saved successfully.";
      setSuccessMsg(ok);
      toast.success(ok);
      setModalOpen(false);
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg =
        err.message ||
        (ar
          ? "تعذر حفظ الاشتراك. قد يتطلب الإجراء تحققًا إضافيًا."
          : "Unable to save subscription. Step-up verification may be required.");
      setModalError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function quickAction(mode: "renew" | "change") {
    if (busy || !form.tenant) return;
    if (mode === "change" && (!plansLoaded || !form.plan_id)) return;
    setBusy(true);
    setModalError("");
    setErrorMsg("");
    setSuccessMsg("");
    try {
      if (mode === "renew") {
        await providerSend(
          `/api/v1/super/companies/${form.tenant}/subscription/renew`,
          "POST",
          {},
        );
      } else {
        await providerSend(
          `/api/v1/super/companies/${form.tenant}/subscription/change-plan`,
          "POST",
          { plan_id: form.plan_id },
        );
      }
      const ok =
        mode === "renew"
          ? ar
            ? "تم تجديد الاشتراك بنجاح."
            : "Subscription renewed."
          : ar
            ? "تم تغيير الباقة دون حذف البيانات."
            : "Plan changed without deleting data.";
      setSuccessMsg(ok);
      toast.success(ok);
      setModalOpen(false);
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg =
        err.message ||
        (ar ? "تعذر تنفيذ العملية على الاشتراك." : "Unable to update subscription.");
      setModalError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<CreditCard className="h-5 w-5" />}
        title={ar ? "إدارة الاشتراكات واستثناءات الحدود" : "Subscriptions & Quota Overrides"}
        subtitle={
          ar
            ? "ربط الشركات بباقات المنصة، تجديد الفترات الزمنية، وتخصيص حدود السعة لكل شركة."
            : "Assign plans to tenant workspaces, renew billing cycles, and configure custom limit overrides."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void load()}
              className="btn-outline"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>{ar ? "تحديث" : "Refresh"}</span>
            </button>
            <CapabilityAction requiredCapabilities={["company.subscription.manage", "plans.manage"]}>
              <button
                type="button"
                onClick={() => openAssignModal()}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>{ar ? "تعيين / تحديث اشتراك" : "Assign / Update Subscription"}</span>
              </button>
            </CapabilityAction>
          </div>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{errorMsg}</span>
        </div>
      )}

      {plansError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="flex-1 font-medium">{ar ? "تعذر تحميل الباقات. أعد المحاولة قبل تعيين الاشتراك أو تغيير الباقة." : "Plans could not be loaded. Retry before assigning a subscription or changing its plan."}</span>
          <button type="button" disabled={loading} onClick={() => void load()} className="btn-outline">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />{ar ? "إعادة المحاولة" : "Retry"}
          </button>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span className="font-medium">{successMsg}</span>
        </div>
      )}

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <EmptyState />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "الشركة" : "Company"}</th>
                <th>{ar ? "رمز الباقة" : "Plan Code"}</th>
                <th>{ar ? "حالة الاشتراك" : "Subscription Status"}</th>
                <th>{ar ? "نهاية الفترة" : "Current Period Ends"}</th>
                <th>{ar ? "التفاصيل" : "Details"}</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => (
                <tr key={company.id}>
                  <td className="font-bold text-slate-900">{company.display_name}</td>
                  <td>
                    <StatusBadge
                      variant={company.plan_code ? "info" : "neutral"}
                      label={
                        company.plan_code ? (
                          <bdi dir="ltr" className="font-mono uppercase">
                            {company.plan_code}
                          </bdi>
                        ) : ar ? (
                          "غير محددة"
                        ) : (
                          "None"
                        )
                      }
                    />
                  </td>
                  <td>
                    <StatusBadge status={company.subscription_status ?? "INACTIVE"} dot />
                  </td>
                  <td className="text-slate-600 text-xs">
                    {company.current_period_ends_at ? (
                      <span className="ltr-nums font-mono">
                        {formatDate(company.current_period_ends_at, locale)}
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        {ar ? "بلا تاريخ" : "No end date"}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CapabilityAction requiredCapabilities={["company.subscription.manage", "plans.manage"]}>
                        <button
                          type="button"
                          onClick={() => openAssignModal(company.id)}
                          className="btn-outline btn-sm"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>{ar ? "تعديل الاشتراك" : "Manage"}</span>
                        </button>
                      </CapabilityAction>
                      <Link
                        href={`/dashboard/companies/${company.id}`}
                        className="btn-ghost btn-sm"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{ar ? "عرض الشركة" : "Open"}</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => {
          if (!busy) setModalOpen(false);
        }}
        maxWidth="2xl"
        title={
          <span className="inline-flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[var(--primary)]" />
            <span>
              {ar ? "تعيين أو تحديث اشتراك شركة" : "Assign or Modify Company Subscription"}
            </span>
          </span>
        }
      >
        <form onSubmit={(e) => void assign(e)} className="space-y-5">
          {modalError && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          {plansError && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="flex-1">
                {ar
                  ? "تعذر تحميل الباقات. أعد المحاولة قبل تعيين الاشتراك أو تغيير الباقة."
                  : "Plans could not be loaded. Retry before assigning a subscription or changing its plan."}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => void load()}
                className="btn-outline btn-sm"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                {ar ? "إعادة المحاولة" : "Retry"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField label={ar ? "الشركة" : "Target Company"} htmlFor="sub-company" required>
              <select
                id="sub-company"
                required
                className="input"
                value={form.tenant}
                onChange={(event) => setForm({ ...form, tenant: event.target.value })}
              >
                <option value="">{ar ? "اختر الشركة…" : "Select company…"}</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.display_name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={ar ? "الباقة" : "Subscription Plan"} htmlFor="sub-plan" required>
              <select
                id="sub-plan"
                required
                disabled={!plansLoaded || loading}
                className="input"
                value={form.plan_id}
                onChange={(event) => setForm({ ...form, plan_id: event.target.value })}
              >
                <option value="">{ar ? "اختر الباقة…" : "Select plan…"}</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.display_name} ({plan.code})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={ar ? "دورة الفوترة" : "Billing Cycle"} htmlFor="sub-cycle" required>
              <select
                id="sub-cycle"
                className="input"
                value={form.billing_cycle}
                onChange={(event) =>
                  setForm({ ...form, billing_cycle: event.target.value })
                }
              >
                <option value="MONTHLY">{ar ? "شهري" : "Monthly"}</option>
                <option value="ANNUAL">{ar ? "سنوي" : "Annual"}</option>
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <FormField
              label={ar ? "مفتاح الحد المراد تجاوزه (اختياري)" : "Limit Key Override (Optional)"}
              htmlFor="sub-limit-key"
            >
              <select
                id="sub-limit-key"
                className="input"
                value={form.key}
                onChange={(event) => setForm({ ...form, key: event.target.value })}
              >
                <option value="max_users">
                  {ar ? "الحد الأقصى للمستخدمين (max_users)" : "Max Users (max_users)"}
                </option>
                <option value="max_leads_per_month">
                  {ar
                    ? "الحد الشهري للعملاء المحتملين (max_leads_per_month)"
                    : "Monthly Leads (max_leads_per_month)"}
                </option>
              </select>
            </FormField>

            <FormField
              label={ar ? "القيمة المخصصة" : "Custom Limit Value"}
              htmlFor="sub-limit-value"
            >
              <input
                id="sub-limit-value"
                type="number"
                min="0"
                dir="ltr"
                className="input tabular-nums"
                placeholder={ar ? "اتركه فارغًا لاعتماد حد الباقة" : "Leave blank for default"}
                value={form.value}
                onChange={(event) => setForm({ ...form, value: event.target.value })}
              />
            </FormField>

            <FormField
              label={ar ? "سبب الاستثناء" : "Override Reason"}
              htmlFor="sub-limit-reason"
            >
              <input
                id="sub-limit-reason"
                className="input"
                placeholder={ar ? "مثال: اتفاقية عميل مؤسسي" : "e.g. Enterprise contract"}
                value={form.reason}
                onChange={(event) => setForm({ ...form, reason: event.target.value })}
              />
            </FormField>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={busy || !form.tenant}
              className="btn-outline"
              onClick={() => void quickAction("renew")}
            >
              {ar ? "تجديد الشركة المختارة" : "Renew Selected"}
            </button>
            <button
              type="button"
              disabled={busy || !plansLoaded || !form.tenant || !form.plan_id}
              className="btn-outline"
              onClick={() => void quickAction("change")}
            >
              {ar ? "تغيير الباقة فقط" : "Change Plan Only"}
            </button>
            <button
              type="submit"
              disabled={busy || !plansLoaded || !form.tenant || !form.plan_id}
              className="btn-primary"
            >
              {busy
                ? ar
                  ? "جارٍ الحفظ…"
                  : "Saving…"
                : ar
                  ? "حفظ وتفعيل الاشتراك"
                  : "Save Subscription"}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
