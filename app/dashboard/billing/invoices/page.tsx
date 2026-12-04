"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Receipt,
  Plus,
  Search,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Banknote,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { CapabilityAction } from "@/components/auth/CapabilityGuard";
import { formatProviderError, providerGet, providerSend } from "@/lib/provider-api";
import {
  DEFAULT_SUPPORTED_CURRENCIES,
  enumLabel,
  formatDate,
  formatMoney,
  formatNumber,
  type ProviderCurrencySettings,
} from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";

type InvoiceSummary = {
  id: string;
  invoice_number: string;
  tenant_id: string;
  tenant_display_name: string | null;
  tenant_slug: string | null;
  status: string;
  plan_name: string | null;
  billing_cycle: string;
  currency_code: string;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
  due_date: string | null;
  entitlements_applied_at: string | null;
  created_at: string;
};

type InvoicesMeta = {
  total: number;
  default_currency_code?: string;
  summary?: {
    total: number;
    paid_count: number;
    overdue_count: number;
    outstanding_amount: string;
    collected_amount: string;
  };
  summary_by_currency?: Record<
    string,
    {
      currency_code: string;
      total: number;
      paid_count: number;
      overdue_count: number;
      outstanding_amount: string;
      collected_amount: string;
    }
  >;
};

type CompanyOption = { id: string; display_name: string; slug: string };
type PlanOption = {
  id: string;
  code: string;
  display_name: string;
  monthly_price?: string;
  yearly_price?: string;
  currency_code?: string;
};

export default function ProviderInvoicesPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);
  const router = useRouter();

  const [items, setItems] = useState<InvoiceSummary[]>([]);
  const [meta, setMeta] = useState<InvoicesMeta>({ total: 0 });
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [defaultCurrency, setDefaultCurrency] = useState("SAR");
  const [supportedCurrencies, setSupportedCurrencies] = useState<string[]>(DEFAULT_SUPPORTED_CURRENCIES);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Direct Invoice Builder
  const [tenantId, setTenantId] = useState("");
  const [planId, setPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY" | "CUSTOM">("YEARLY");
  const [durationDays, setDurationDays] = useState("365");
  const [currencyCode, setCurrencyCode] = useState("SAR");
  const [taxRatePercent, setTaxRatePercent] = useState("15");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [dueDate, setDueDate] = useState("");
  const [applyNow, setApplyNow] = useState(false);
  const [lines, setLines] = useState([
    { item_type: "PLAN" as "PLAN" | "ADDON" | "FEATURE" | "CUSTOM", description: "", quantity: "1", unit_price: "0" },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ per_page: "50" });
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter) params.set("status", statusFilter);

      const [invRes, compRes, planRes, currRes] = await Promise.all([
        providerGet<{ data: InvoiceSummary[]; meta: InvoicesMeta }>(
          `/api/v1/provider/invoices?${params.toString()}`,
        ),
        providerGet<{ data: CompanyOption[] }>("/api/v1/super/companies?per_page=100").catch(() => ({
          data: [] as CompanyOption[],
        })),
        providerGet<{ data: PlanOption[] }>("/api/v1/provider/plans").catch(() => ({
          data: [] as PlanOption[],
        })),
        providerGet<{ data: ProviderCurrencySettings }>("/api/v1/super/settings/currency").catch(() => null),
      ]);

      setItems(invRes.data ?? []);
      setMeta(invRes.meta ?? { total: 0 });
      setCompanies(compRes.data ?? []);
      setPlans(planRes.data ?? []);
      const nextDefault =
        currRes?.data?.default_currency_code || invRes.meta?.default_currency_code || "SAR";
      setDefaultCurrency(nextDefault);
      if (Array.isArray(currRes?.data?.supported_currencies) && currRes.data.supported_currencies.length > 0) {
        setSupportedCurrencies(currRes.data.supported_currencies);
      }
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تحميل فواتير الاشتراكات.",
          en: "Failed to load invoices.",
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, locale]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(timer);
  }, [load]);

  function openCreate() {
    const firstComp = companies[0];
    const firstPlan = plans[0];
    setTenantId(firstComp?.id ?? "");
    setPlanId(firstPlan?.id ?? "");
    setBillingCycle("YEARLY");
    setDurationDays("365");
    setCurrencyCode(firstPlan?.currency_code ?? defaultCurrency);
    setTaxRatePercent("15");
    setDiscountAmount("0");
    setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setApplyNow(false);
    setLines([
      {
        item_type: "PLAN",
        description: firstPlan ? `${firstPlan.display_name} — Subscription` : "Platform Subscription",
        quantity: "1",
        unit_price: String(firstPlan?.yearly_price ?? "0"),
      },
    ]);
    setIsModalOpen(true);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (busy || !tenantId) return;
    setBusy(true);
    try {
      const res = await providerSend<{ data: { id: string } }>("/api/v1/provider/invoices", "POST", {
        tenant_id: tenantId,
        plan_id: planId || null,
        billing_cycle: billingCycle,
        duration_days: durationDays ? Number.parseInt(durationDays, 10) : null,
        status: "ISSUED",
        currency_code: currencyCode,
        discount_amount: Number.parseFloat(discountAmount || "0") || 0,
        tax_rate_percent: Number.parseFloat(taxRatePercent || "0") || 0,
        due_date: dueDate || null,
        apply_plan_entitlements: applyNow,
        items: lines.map((l) => ({
          item_type: l.item_type,
          description: l.description.trim(),
          quantity: Number.parseFloat(l.quantity || "1") || 1,
          unit_price: Number.parseFloat(l.unit_price || "0") || 0,
        })),
      });
      toast.success(t("تم إصدار فاتورة الاشتراك بنجاح.", "Subscription invoice issued."));
      setIsModalOpen(false);
      router.push(`/dashboard/billing/invoices/${res.data.id}`);
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر إصدار الفاتورة.",
          en: "Failed to create invoice.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  const summary = meta.summary ?? {
    total: items.length,
    paid_count: 0,
    overdue_count: 0,
    outstanding_amount: "0.00",
    collected_amount: "0.00",
  };

  const currencyOptions = Array.from(
    new Set([...supportedCurrencies, ...(currencyCode ? [currencyCode] : [])]),
  );

  const summaryByCurrencyEntries = meta.summary_by_currency
    ? Object.values(meta.summary_by_currency)
    : [];
  const collectedBuckets = summaryByCurrencyEntries.filter(
    (entry) => Number.parseFloat(entry.collected_amount) > 0 || summaryByCurrencyEntries.length === 1,
  );
  const outstandingBuckets = summaryByCurrencyEntries.filter(
    (entry) => Number.parseFloat(entry.outstanding_amount) > 0 || summaryByCurrencyEntries.length === 1,
  );

  const collectedDisplay =
    collectedBuckets.length > 1 ? (
      <div className="flex flex-col gap-1.5 pt-0.5">
        {collectedBuckets.map((entry) => (
          <span
            key={entry.currency_code}
            className="ltr-nums inline-flex w-fit max-w-full items-center rounded-lg border border-emerald-100 bg-emerald-50/75 px-2 py-0.5 text-sm font-extrabold text-slate-900 leading-snug"
          >
            {formatMoney(entry.collected_amount, entry.currency_code, locale)}
          </span>
        ))}
      </div>
    ) : collectedBuckets.length === 1 ? (
      <span className="ltr-nums">
        {formatMoney(collectedBuckets[0].collected_amount, collectedBuckets[0].currency_code, locale)}
      </span>
    ) : (
      <span className="ltr-nums">
        {formatMoney(
          summaryByCurrencyEntries.length > 0 ? 0 : summary.collected_amount,
          defaultCurrency,
          locale,
        )}
      </span>
    );

  const outstandingDisplay =
    outstandingBuckets.length > 1 ? (
      <div className="flex flex-col gap-1.5 pt-0.5">
        {outstandingBuckets.map((entry) => (
          <span
            key={entry.currency_code}
            className="ltr-nums inline-flex w-fit max-w-full items-center rounded-lg border border-amber-100 bg-amber-50/75 px-2 py-0.5 text-sm font-extrabold text-slate-900 leading-snug"
          >
            {formatMoney(entry.outstanding_amount, entry.currency_code, locale)}
          </span>
        ))}
      </div>
    ) : outstandingBuckets.length === 1 ? (
      <span className="ltr-nums">
        {formatMoney(
          outstandingBuckets[0].outstanding_amount,
          outstandingBuckets[0].currency_code,
          locale,
        )}
      </span>
    ) : (
      <span className="ltr-nums">
        {formatMoney(
          summaryByCurrencyEntries.length > 0 ? 0 : summary.outstanding_amount,
          defaultCurrency,
          locale,
        )}
      </span>
    );

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<Receipt className="w-5 h-5" />}
        title={t("فواتير اشتراكات الشركات والتحصيل", "Subscription Invoices & Settlements")}
        subtitle={t(
          "متابعة فواتير اشتراكات الشركات، تسجيل الدفعات البنكية، والتفعيل التلقائي للباقات.",
          "Manage B2B subscription invoices, record settlements, and trigger automatic plan activation.",
        )}
        actions={
          <>
            <button type="button" onClick={() => void load()} disabled={loading} className="btn-outline">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>{t("تحديث", "Refresh")}</span>
            </button>
            <CapabilityAction requiredCapabilities={["billing.manage", "company.subscription.manage", "plans.manage"]}><button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" />
              <span>{t("إصدار فاتورة مباشرة", "Issue Invoice")}</span>
            </button></CapabilityAction>
          </>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-4">
        <StatCard
          label={t("إجمالي الفواتير", "Total Invoices")}
          value={formatNumber(summary.total, locale, { isolate: false })}
          tone="primary"
          icon={<Receipt className="w-5 h-5" />}
        />
        <StatCard
          label={t("إجمالي المحصّل", "Collected Revenue")}
          value={collectedDisplay}
          tone="emerald"
          icon={<Banknote className="w-5 h-5" />}
        />
        <StatCard
          label={t("مبالغ قيد التحصيل", "Outstanding Balance")}
          value={outstandingDisplay}
          tone="amber"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
        <StatCard
          label={t("فواتير متأخرة السداد", "Overdue Invoices")}
          value={formatNumber(summary.overdue_count, locale, { isolate: false })}
          tone="rose"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("بحث برقم الفاتورة أو اسم الشركة...", "Search invoice # or company...")}
            className="input ps-10"
          />
        </div>
        <select
          aria-label={t("تصفية حسب حالة الفاتورة", "Filter by invoice status")}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input sm:w-52"
        >
          <option value="">{t("جميع الحالات", "All Statuses")}</option>
          {(["DRAFT", "ISSUED", "PARTIALLY_PAID", "PAID", "VOID"] as const).map((code) => (
            <option key={code} value={code}>
              {enumLabel("billing_status", code, locale)}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {items.length === 0 && !loading ? (
          <EmptyState
            isSearch={Boolean(search || statusFilter)}
            searchQuery={search}
            title={t("لا توجد فواتير اشتراكات بعد", "No subscription invoices yet")}
            description={t(
              "تظهر هنا الفواتير المحولة من عروض الأسعار أو المصدرة مباشرة للشركات.",
              "Invoices converted from B2B quotations or issued directly appear here.",
            )}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("رقم الفاتورة", "Invoice #")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الشركة", "Company")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الباقة", "Plan")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الإجمالي / المتبقي", "Total / Due")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("تاريخ الاستحقاق", "Due Date")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الحالة", "Status")}</th>
                  <th className="px-5 py-3.5 text-end whitespace-nowrap">{t("عرض", "View")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                      <bdi dir="ltr">{inv.invoice_number}</bdi>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{inv.tenant_display_name}</div>
                      {inv.tenant_slug && (
                        <div className="text-xs text-slate-500 font-mono">
                          <bdi dir="ltr">{inv.tenant_slug}</bdi>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-800">{inv.plan_name ?? t("مخصص", "Custom")}</div>
                      <div className="text-xs text-slate-500">{enumLabel("billing_cycle", inv.billing_cycle, locale)}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="ltr-nums font-mono font-bold text-slate-900 w-fit">
                        {formatMoney(inv.total_amount, inv.currency_code, locale)}
                      </div>
                      {Number.parseFloat(inv.balance_due) > 0 && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-amber-700">
                          <span className="font-medium">{t("المتبقي:", "Due:")}</span>
                          <span className="ltr-nums font-mono font-semibold">
                            {formatMoney(inv.balance_due, inv.currency_code, locale)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {inv.due_date ? (
                        <span className="ltr-nums font-mono">{formatDate(inv.due_date, locale)}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={inv.status} dot />
                        {inv.entitlements_applied_at && (
                          <StatusBadge variant="info" label={t("مفعّلة", "Activated")} />
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-end whitespace-nowrap">
                      <Link
                        href={`/dashboard/billing/invoices/${inv.id}`}
                        className="btn-outline btn-sm inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t("إدارة وطباعة", "Manage")}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Direct Invoice Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => !busy && setIsModalOpen(false)}
        title={t("إصدار فاتورة اشتراك مباشرة", "Issue Direct Subscription Invoice")}
        maxWidth="3xl"
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={t("الشركة", "Company")} htmlFor="di-company" required>
              <select
                id="di-company"
                required
                className="input"
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
              >
                <option value="">{t("— اختر الشركة —", "— Select Company —")}</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.display_name} ({c.slug})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={t("الباقة", "Plan")} htmlFor="di-plan">
              <select
                id="di-plan"
                className="input"
                value={planId}
                onChange={(e) => {
                  setPlanId(e.target.value);
                  const found = plans.find((p) => p.id === e.target.value);
                  if (found) {
                    if (found.currency_code) setCurrencyCode(found.currency_code);
                    const price = billingCycle === "YEARLY" ? found.yearly_price ?? "0" : found.monthly_price ?? "0";
                    setLines([{ item_type: "PLAN", description: `${found.display_name} (${billingCycle})`, quantity: "1", unit_price: String(price) }]);
                  }
                }}
              >
                <option value="">{t("بدون باقة محددة", "Custom")}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name} ({p.code})
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <FormField label={t("الدورة", "Cycle")} htmlFor="di-cycle">
              <select
                id="di-cycle"
                className="input"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as "MONTHLY" | "YEARLY" | "CUSTOM")}
              >
                <option value="MONTHLY">{enumLabel("billing_cycle", "MONTHLY", locale)}</option>
                <option value="YEARLY">{enumLabel("billing_cycle", "YEARLY", locale)}</option>
                <option value="CUSTOM">{enumLabel("billing_cycle", "CUSTOM", locale)}</option>
              </select>
            </FormField>
            <FormField label={t("العملة", "Currency")} htmlFor="di-curr">
              <select
                id="di-curr"
                className="input font-mono"
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
              >
                {currencyOptions.map((curr) => (
                  <option key={curr} value={curr}>
                    {curr}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label={t("المدة بالأيام", "Duration Days")} htmlFor="di-days">
              <input id="di-days" type="number" min="1" dir="ltr" className="input font-mono" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} />
            </FormField>
            <FormField label={t("الضريبة %", "Tax %")} htmlFor="di-tax">
              <input id="di-tax" type="number" min="0" max="100" step="0.01" dir="ltr" className="input font-mono" value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} />
            </FormField>
            <FormField label={t("تاريخ الاستحقاق", "Due Date")} htmlFor="di-due">
              <input id="di-due" type="date" dir="ltr" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">{t("البنود", "Line Items")}</span>
              <button
                type="button"
                onClick={() => setLines([...lines, { item_type: "ADDON", description: "", quantity: "1", unit_price: "0" }])}
                className="btn-outline btn-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t("بند إضافي", "Add Line")}</span>
              </button>
            </div>
            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  required
                  placeholder={t("وصف البند", "Description")}
                  className="input col-span-6"
                  value={line.description}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, description: e.target.value };
                    setLines(next);
                  }}
                />
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  dir="ltr"
                  className="input col-span-2 font-mono"
                  value={line.quantity}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, quantity: e.target.value };
                    setLines(next);
                  }}
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  dir="ltr"
                  className="input col-span-3 font-mono"
                  value={line.unit_price}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx] = { ...line, unit_price: e.target.value };
                    setLines(next);
                  }}
                />
                <button
                  type="button"
                  disabled={lines.length <= 1}
                  onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                  className="col-span-1 p-2 text-rose-500 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-semibold text-emerald-950 cursor-pointer">
            <input type="checkbox" checked={applyNow} onChange={(e) => setApplyNow(e.target.checked)} />
            <span>
              {t(
                "تفعيل الباقة للشركة فور إصدار الفاتورة (أو اتركه ليُفعّل تلقائيًا عند تسجيل السداد)",
                "Activate plan immediately on issue (otherwise activates upon payment settlement)",
              )}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">
              {t("إلغاء", "Cancel")}
            </button>
            <button type="submit" disabled={busy || !tenantId} className="btn-primary">
              <span>{busy ? t("جارٍ الإصدار...", "Issuing...") : t("إصدار الفاتورة", "Issue Invoice")}</span>
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
