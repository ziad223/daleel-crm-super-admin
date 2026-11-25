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
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";

type Company = {
  id: string;
  display_name: string;
  plan_code: string | null;
  subscription_status: string | null;
  current_period_ends_at: string | null;
};
type Plan = { id: string; code: string; display_name: string };

export default function SubscriptionsPage() {
  const ar = useLanguage().locale === "ar";
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    tenant: "",
    plan_id: "",
    billing_cycle: "MONTHLY",
    key: "max_users",
    value: "",
    reason: "",
  });

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cBody, pBody] = await Promise.all([
        providerGet<{ data: Company[] }>("/api/v1/super/companies"),
        providerGet<{ data: Plan[] }>("/api/v1/super/plans").catch(() => ({
          data: [] as Plan[],
        })),
      ]);
      setCompanies(cBody.data);
      setPlans(pBody.data);
    } catch {
      setErrorMsg(
        ar ? "تعذر تحميل بيانات الاشتراكات." : "Unable to load subscriptions.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  async function assign(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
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
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg =
        err.message ||
        (ar
          ? "تعذر حفظ الاشتراك. قد يتطلب الإجراء تحققًا إضافيًا."
          : "Unable to save subscription. Step-up verification may be required.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function quickAction(mode: "renew" | "change") {
    if (busy || !form.tenant) return;
    if (mode === "change" && !form.plan_id) return;
    setBusy(true);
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
      await load();
    } catch (caught) {
      const err = caught as ApiError;
      const msg =
        err.message ||
        (ar ? "تعذر تنفيذ العملية على الاشتراك." : "Unable to update subscription.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {ar ? "إدارة الاشتراكات واستثناءات الحدود" : "Subscriptions & Quota Overrides"}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {ar
                ? "ربط الشركات بباقات المنصة، تجديد الفترات الزمنية، وتخصيص حدود السعة لكل شركة."
                : "Assign plans to tenant workspaces, renew billing cycles, and configure custom limit overrides."}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading || busy}
          onClick={() => void load()}
          className="btn-outline"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>{ar ? "تحديث" : "Refresh"}</span>
        </button>
      </div>

      {/* Banners */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{errorMsg}</span>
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

      {/* Assignment & Override Form Card */}
      <form
        onSubmit={(e) => void assign(e)}
        className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
          <Sliders className="w-4 h-4 text-[var(--primary)]" />
          <h2 className="font-bold text-slate-900">
            {ar ? "تعيين أو تحديث اشتراك شركة" : "Assign or Modify Company Subscription"}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              {ar ? "الشركة *" : "Target Company *"}
            </label>
            <select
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
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              {ar ? "الباقة *" : "Subscription Plan *"}
            </label>
            <select
              required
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
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              {ar ? "دورة الفوترة *" : "Billing Cycle *"}
            </label>
            <select
              className="input"
              value={form.billing_cycle}
              onChange={(event) =>
                setForm({ ...form, billing_cycle: event.target.value })
              }
            >
              <option value="MONTHLY">{ar ? "شهري (MONTHLY)" : "Monthly"}</option>
              <option value="ANNUAL">{ar ? "سنوي (ANNUAL)" : "Annual"}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              {ar ? "مفتاح الحد المراد تجاوزه (اختياري)" : "Limit Key Override (Optional)"}
            </label>
            <select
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
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              {ar ? "القيمة المخصصة" : "Custom Limit Value"}
            </label>
            <input
              type="number"
              min="0"
              dir="ltr"
              className="input"
              placeholder={ar ? "اتركه فارغًا لاعتماد حد الباقة" : "Leave blank for default"}
              value={form.value}
              onChange={(event) => setForm({ ...form, value: event.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              {ar ? "سبب الاستثناء" : "Override Reason"}
            </label>
            <input
              className="input"
              placeholder={ar ? "مثال: اتفاقية عميل مؤسسي" : "e.g. Enterprise contract"}
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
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
            disabled={busy || !form.tenant || !form.plan_id}
            className="btn-outline"
            onClick={() => void quickAction("change")}
          >
            {ar ? "تغيير الباقة فقط" : "Change Plan Only"}
          </button>
          <button type="submit" disabled={busy} className="btn-accent">
            {busy ? (ar ? "جارٍ الحفظ…" : "Saving…") : ar ? "حفظ وتفعيل الاشتراك" : "Save Subscription"}
          </button>
        </div>
      </form>

      {/* Subscriptions Overview Table */}
      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {ar ? "جارٍ تحميل اشتراكات الشركات…" : "Loading company subscriptions…"}
          </div>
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
                    <span className="badge badge-info">
                      {company.plan_code ?? (ar ? "غير محددة" : "None")}
                    </span>
                  </td>
                  <td>
                    <span
                      className={
                        company.subscription_status === "ACTIVE"
                          ? "badge badge-success"
                          : "badge badge-neutral"
                      }
                    >
                      {company.subscription_status ?? (ar ? "غير نشط" : "Inactive")}
                    </span>
                  </td>
                  <td className="text-slate-600 text-xs">
                    {company.current_period_ends_at
                      ? new Date(company.current_period_ends_at).toLocaleDateString(
                          ar ? "ar-EG" : "en-US",
                        )
                      : ar
                        ? "بلا تاريخ"
                        : "No end date"}
                  </td>
                  <td>
                    <Link
                      href={`/dashboard/companies/${company.id}`}
                      className="btn-ghost btn-sm"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{ar ? "عرض الشركة" : "Open"}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
