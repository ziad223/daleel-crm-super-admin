"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Inbox,
  Search,
  RefreshCw,
  CheckCircle2,
  PhoneCall,
  Sparkles,
  FileText,
  Rocket,
  X,
  Copy,
  ExternalLink,
  Building2,
  Mail,
  Phone,
  Clock,
  Globe,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatProviderError, providerGet, providerSend } from "@/lib/provider-api";
import { enumLabel, formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";
import { useProviderAuthz } from "@/components/auth/ProviderAuthorizationProvider";

type InquiryStatus = "NEW" | "CONTACTED" | "QUALIFIED" | "DEMO_CREATED" | "QUOTED" | "CLOSED" | "SPAM";
type InquiryType = "CONTACT" | "DEMO_REQUEST" | "PRICING" | "PARTNERSHIP";

type MarketingInquiry = {
  id: string;
  inquiry_number: string;
  inquiry_type: InquiryType;
  full_name: string;
  company_name: string | null;
  email: string;
  phone: string | null;
  company_size: string | null;
  interested_plan_code: string | null;
  subject: string | null;
  message: string;
  locale: string;
  status: InquiryStatus;
  source_path: string | null;
  utm: Record<string, string>;
  provider_notes: string | null;
  converted_tenant_id: string | null;
  converted_tenant_name: string | null;
  converted_tenant_slug: string | null;
  converted_quotation_id: string | null;
  converted_quote_number: string | null;
  created_at: string;
  updated_at: string;
};

type InquiriesSummary = {
  total: number;
  new: number;
  contacted: number;
  qualified: number;
  converted: number;
};

type InquiriesListResponse = {
  data: MarketingInquiry[];
  meta: {
    page: number;
    per_page: number;
    total: number;
    summary: InquiriesSummary;
  };
};

type PlanOption = {
  id: string;
  code: string;
  display_name: string;
  monthly_price: string;
  yearly_price: string;
  currency_code: string;
  is_active: boolean;
};

type DemoCredentials = {
  login_url: string;
  hostname: string;
  slug: string;
  admin_email: string;
  admin_password: string;
  duration_days: number;
};

const TYPE_LABELS: Record<InquiryType, { ar: string; en: string }> = {
  CONTACT: { ar: "تواصل عام", en: "Contact" },
  DEMO_REQUEST: { ar: "طلب تجربة", en: "Demo Request" },
  PRICING: { ar: "استفسار أسعار", en: "Pricing" },
  PARTNERSHIP: { ar: "شراكة", en: "Partnership" },
};

const STATUS_LABELS: Record<InquiryStatus, { ar: string; en: string }> = {
  NEW: { ar: "جديد", en: "New" },
  CONTACTED: { ar: "تم التواصل", en: "Contacted" },
  QUALIFIED: { ar: "مؤهل", en: "Qualified" },
  DEMO_CREATED: { ar: "تم إنشاء ديمو", en: "Demo Created" },
  QUOTED: { ar: "تم إرسال عرض سعر", en: "Quoted" },
  CLOSED: { ar: "مغلق", en: "Closed" },
  SPAM: { ar: "مزعج", en: "Spam" },
};

export default function MarketingInquiriesPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { hasAny } = useProviderAuthz();
  const canProvisionDemo = hasAny(["company.provision", "company.subscription.manage"]);

  const [inquiries, setInquiries] = useState<MarketingInquiry[]>([]);
  const [summary, setSummary] = useState<InquiriesSummary>({ total: 0, new: 0, contacted: 0, qualified: 0, converted: 0 });
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("");

  const [selected, setSelected] = useState<MarketingInquiry | null>(null);
  const [editStatus, setEditStatus] = useState<InquiryStatus>("NEW");
  const [editNotes, setEditNotes] = useState<string>("");
  const [savingDetail, setSavingDetail] = useState<boolean>(false);

  // One-click Demo modal sub-panel
  const [showDemoForm, setShowDemoForm] = useState<boolean>(false);
  const [demoDisplayName, setDemoDisplayName] = useState<string>("");
  const [demoSlug, setDemoSlug] = useState<string>("");
  const [demoDuration, setDemoDuration] = useState<number>(14);
  const [demoTemplate, setDemoTemplate] = useState<"general" | "real_estate" | "trading" | "services">("general");
  const [demoPlanId, setDemoPlanId] = useState<string>("");
  const [convertingDemo, setConvertingDemo] = useState<boolean>(false);
  const [createdCredentials, setCreatedCredentials] = useState<DemoCredentials | null>(null);

  // One-click Quotation sub-panel
  const [showQuoteForm, setShowQuoteForm] = useState<boolean>(false);
  const [quotePlanId, setQuotePlanId] = useState<string>("");
  const [quoteCycle, setQuoteCycle] = useState<"MONTHLY" | "YEARLY" | "CUSTOM">("MONTHLY");
  const [quoteTaxRate, setQuoteTaxRate] = useState<number>(15);
  const [convertingQuote, setConvertingQuote] = useState<boolean>(false);

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (typeFilter) qs.set("inquiry_type", typeFilter);
      if (search.trim()) qs.set("q", search.trim());
      const res = await providerGet<InquiriesListResponse>(
        `/api/v1/super/marketing/inquiries${qs.toString() ? `?${qs.toString()}` : ""}`,
      );
      setInquiries(res.data ?? []);
      if (res.meta?.summary) {
        setSummary(res.meta.summary);
      }
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تحميل طلبات التواصل",
          en: "Failed to load inquiries",
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [locale, search, statusFilter, typeFilter]);

  useEffect(() => {
    void fetchInquiries();
  }, [fetchInquiries]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await providerGet<{ data: PlanOption[] }>("/api/v1/super/plans");
        setPlans((res.data ?? []).filter((p) => p.is_active !== false));
      } catch {
        // Optional helper for conversion pickers.
      }
    })();
  }, []);

  const openModal = (inq: MarketingInquiry) => {
    setSelected(inq);
    setEditStatus(inq.status);
    setEditNotes(inq.provider_notes ?? "");
    setShowDemoForm(false);
    setShowQuoteForm(false);
    setCreatedCredentials(null);
    setDemoDisplayName(inq.company_name || inq.full_name);
    setDemoSlug("");
    setDemoDuration(14);
    setDemoTemplate("general");
    const matchedPlan = plans.find((p) => p.code.toLowerCase() === (inq.interested_plan_code ?? "").toLowerCase());
    setDemoPlanId(matchedPlan?.id ?? "");
    setQuotePlanId(matchedPlan?.id ?? plans[0]?.id ?? "");
    setQuoteCycle("MONTHLY");
    setQuoteTaxRate(15);
  };

  const handleSaveDetail = async () => {
    if (!selected) return;
    setSavingDetail(true);
    try {
      const res = await providerSend<{ data: MarketingInquiry }>(
        `/api/v1/super/marketing/inquiries/${selected.id}`,
        "PATCH",
        {
          status: editStatus,
          provider_notes: editNotes.trim() === "" ? null : editNotes.trim(),
        },
      );
      setSelected(res.data);
      toast.success(isAr ? "تم تحديث حالة وملاحظات الطلب" : "Inquiry updated");
      await fetchInquiries();
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "فشل تحديث الطلب",
          en: "Failed to update inquiry",
        }),
      );
    } finally {
      setSavingDetail(false);
    }
  };

  const handleConvertDemo = async () => {
    if (!selected) return;
    setConvertingDemo(true);
    try {
      const res = await providerSend<{
        data: { inquiry: MarketingInquiry; credentials: DemoCredentials };
      }>(`/api/v1/super/marketing/inquiries/${selected.id}/convert-demo`, "POST", {
        display_name: demoDisplayName.trim() || selected.company_name || selected.full_name,
        slug: demoSlug.trim() || undefined,
        duration_days: demoDuration,
        demo_template: demoTemplate,
        demo_locale: selected.locale === "en" ? "en" : "ar",
        plan_id: demoPlanId || undefined,
      });
      setSelected(res.data.inquiry);
      setEditStatus(res.data.inquiry.status);
      setCreatedCredentials(res.data.credentials);
      setShowDemoForm(false);
      toast.success(isAr ? "تم إنشاء البيئة التجريبية بنجاح!" : "Demo workspace provisioned successfully!");
      await fetchInquiries();
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "فشل إنشاء البيئة التجريبية",
          en: "Failed to launch demo",
        }),
      );
    } finally {
      setConvertingDemo(false);
    }
  };

  const handleConvertQuotation = async () => {
    if (!selected) return;
    setConvertingQuote(true);
    try {
      const res = await providerSend<{
        data: { inquiry: MarketingInquiry; quotation: { id: string; quote_number: string } };
      }>(`/api/v1/super/marketing/inquiries/${selected.id}/convert-quotation`, "POST", {
        plan_id: quotePlanId || undefined,
        billing_cycle: quoteCycle,
        tax_rate_percent: quoteTaxRate,
      });
      setSelected(res.data.inquiry);
      setEditStatus(res.data.inquiry.status);
      setShowQuoteForm(false);
      toast.success(
        isAr
          ? `تم إنشاء عرض السعر ${res.data.quotation.quote_number} بنجاح`
          : `Quotation ${res.data.quotation.quote_number} created`,
      );
      await fetchInquiries();
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "فشل إنشاء عرض السعر",
          en: "Failed to create quotation",
        }),
      );
    } finally {
      setConvertingQuote(false);
    }
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(isAr ? `تم نسخ ${label}` : `Copied ${label}`);
  };

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<Inbox className="h-5 w-5" />}
        title={isAr ? "صندوق طلبات التواصل وطلبات التجربة" : "Contact & Demo Inquiries Inbox"}
        subtitle={
          isAr
            ? "إدارة الطلبات الواردة من الموقع التسويقي وتحويلها بنقرة واحدة إلى بيئة تجريبية أو عرض سعر B2B."
            : "Triage leads submitted on the marketing website and convert them to a live demo or B2B quotation in one click."
        }
        actions={
          <>
            <Link href="/dashboard/marketing" className="btn-outline">
              <Globe className="h-4 w-4 text-[var(--primary)]" />
              <span>{isAr ? "إعدادات الموقع (CMS)" : "Marketing CMS"}</span>
            </Link>
            <button
              type="button"
              onClick={() => void fetchInquiries()}
              disabled={loading}
              className="btn-outline"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              <span>{isAr ? "تحديث" : "Refresh"}</span>
            </button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 items-stretch">
        <StatCard
          label={isAr ? "طلبات جديدة" : "New Inquiries"}
          value={formatNumber(summary.new, locale, { isolate: false })}
          tone="blue"
          icon={<Inbox className="h-5 w-5" />}
          subtitle={
            isAr
              ? `الإجمالي: ${formatNumber(summary.total, locale, { isolate: false })}`
              : `Total: ${formatNumber(summary.total, locale, { isolate: false })}`
          }
        />
        <StatCard
          label={isAr ? "تم التواصل" : "Contacted"}
          value={formatNumber(summary.contacted, locale, { isolate: false })}
          tone="amber"
          icon={<PhoneCall className="h-5 w-5" />}
        />
        <StatCard
          label={isAr ? "عملاء مؤهلون" : "Qualified"}
          value={formatNumber(summary.qualified, locale, { isolate: false })}
          tone="violet"
          icon={<Sparkles className="h-5 w-5" />}
        />
        <StatCard
          label={isAr ? "محوّلة (ديمو / عرض سعر)" : "Converted"}
          value={formatNumber(summary.converted, locale, { isolate: false })}
          tone="emerald"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "ابحث برقم الطلب، الاسم، الشركة، أو البريد..." : "Search by INQ#, name, company, email..."}
            className="input ps-10"
          />
        </div>

        <select
          aria-label={isAr ? "تصفية حسب الحالة" : "Filter by status"}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input md:w-48"
        >
          <option value="">{isAr ? "كل الحالات" : "All Statuses"}</option>
          {(Object.keys(STATUS_LABELS) as InquiryStatus[]).map((st) => (
            <option key={st} value={st}>
              {enumLabel("inquiry_status", st, locale)}
            </option>
          ))}
        </select>

        <select
          aria-label={isAr ? "تصفية حسب النوع" : "Filter by type"}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="input md:w-48"
        >
          <option value="">{isAr ? "كل الأنواع" : "All Types"}</option>
          {(Object.keys(TYPE_LABELS) as InquiryType[]).map((tp) => (
            <option key={tp} value={tp}>
              {enumLabel("inquiry_type", tp, locale)}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="table-wrap overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : inquiries.length === 0 ? (
          <EmptyState
            isSearch={Boolean(search.trim() || statusFilter || typeFilter)}
            searchQuery={search}
            title={isAr ? "لا توجد طلبات تواصل حالياً" : "No marketing inquiries yet"}
            description={
              isAr
                ? "ستظهر هنا جميع طلبات التواصل وطلبات الحسابات التجريبية الواردة من الموقع التسويقي."
                : "Contact form submissions and interactive demo requests from the public site appear here."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{isAr ? "الرقم" : "Ref #"}</th>
                  <th>{isAr ? "النوع" : "Type"}</th>
                  <th>{isAr ? "مقدّم الطلب / الشركة" : "Contact / Company"}</th>
                  <th>{isAr ? "الباقة / الحجم" : "Plan / Size"}</th>
                  <th>{isAr ? "الحالة" : "Status"}</th>
                  <th>{isAr ? "التحويلات" : "Conversions"}</th>
                  <th>{isAr ? "التاريخ" : "Date"}</th>
                  <th className="text-end">{isAr ? "إجراء" : "Action"}</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.map((inq) => (
                  <tr key={inq.id}>
                    <td className="font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                      <bdi dir="ltr">{inq.inquiry_number}</bdi>
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusBadge
                        variant={inq.inquiry_type === "DEMO_REQUEST" ? "success" : "neutral"}
                        label={enumLabel("inquiry_type", inq.inquiry_type, locale)}
                      />
                    </td>
                    <td>
                      <div className="font-semibold text-slate-900 text-sm">{inq.full_name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        {inq.company_name && (
                          <>
                            <span>{inq.company_name}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="font-mono">
                          <bdi dir="ltr">{inq.email}</bdi>
                        </span>
                      </div>
                    </td>
                    <td className="text-xs text-slate-600 whitespace-nowrap">
                      {inq.interested_plan_code ? (
                        <bdi dir="ltr" className="font-mono uppercase font-semibold text-slate-700">
                          {inq.interested_plan_code}
                        </bdi>
                      ) : (
                        "—"
                      )}
                      {inq.company_size ? (
                        <span className="text-slate-400">
                          {" · "}
                          <bdi dir="ltr">{inq.company_size}</bdi>
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusBadge
                        status={inq.status}
                        label={enumLabel("inquiry_status", inq.status, locale)}
                        dot
                      />
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="flex flex-wrap gap-1.5">
                        {inq.converted_tenant_id && (
                          <Link
                            href={`/dashboard/companies/${inq.converted_tenant_id}`}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                          >
                            <Rocket className="h-3 w-3 shrink-0" />
                            {inq.converted_tenant_slug ? (
                              <bdi dir="ltr" className="font-mono">
                                {inq.converted_tenant_slug}
                              </bdi>
                            ) : isAr ? (
                              "شركة ديمو"
                            ) : (
                              "Demo"
                            )}
                          </Link>
                        )}
                        {inq.converted_quotation_id && (
                          <Link
                            href={`/dashboard/billing/quotations/${inq.converted_quotation_id}`}
                            className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-100"
                          >
                            <FileText className="h-3 w-3 shrink-0" />
                            {inq.converted_quote_number ? (
                              <bdi dir="ltr" className="font-mono">
                                {inq.converted_quote_number}
                              </bdi>
                            ) : isAr ? (
                              "عرض سعر"
                            ) : (
                              "Quote"
                            )}
                          </Link>
                        )}
                        {!inq.converted_tenant_id && !inq.converted_quotation_id && (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="text-xs text-slate-600 whitespace-nowrap">
                      <span className="ltr-nums font-mono">
                        {formatDate(inq.created_at, locale)}
                      </span>
                    </td>
                    <td className="text-end whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openModal(inq)}
                        className="btn-outline btn-sm"
                      >
                        {isAr ? "عرض وتحويل" : "Open"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inquiry Detail & One-Click Conversion Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    <bdi dir="ltr">{selected.inquiry_number}</bdi>
                  </span>
                  <StatusBadge
                    status={selected.status}
                    label={enumLabel("inquiry_status", selected.status, locale)}
                    dot
                  />
                </div>
                <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>{enumLabel("inquiry_type", selected.inquiry_type, locale)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">
                    <bdi dir="ltr">{selected.source_path || "/contact"}</bdi>
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Contact Overview */}
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="font-semibold">{selected.full_name}</span>
                  {selected.company_name && <span className="text-slate-500">({selected.company_name})</span>}
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="font-mono">
                    <bdi dir="ltr">{selected.email}</bdi>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="font-mono">
                    <bdi dir="ltr">{selected.phone || "—"}</bdi>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="ltr-nums font-mono">
                    {formatDateTime(selected.created_at, locale)}
                  </span>
                </div>
              </div>

              {/* Message */}
              <div className="space-y-1.5">
                {selected.subject && (
                  <p className="text-sm font-bold text-slate-900">{selected.subject}</p>
                )}
                <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {selected.message}
                </div>
              </div>

              {/* Linked Conversion Badges */}
              {(selected.converted_tenant_id || selected.converted_quotation_id) && (
                <div className="flex flex-wrap gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  {selected.converted_tenant_id && (
                    <Link
                      href={`/dashboard/companies/${selected.converted_tenant_id}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 border border-emerald-200 hover:bg-emerald-50"
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      {isAr ? "البيئة التجريبية:" : "Demo Tenant:"} {selected.converted_tenant_name || selected.converted_tenant_slug}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  {selected.converted_quotation_id && (
                    <Link
                      href={`/dashboard/billing/quotations/${selected.converted_quotation_id}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-blue-700 border border-blue-200 hover:bg-blue-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {isAr ? "عرض السعر:" : "Quotation:"} {selected.converted_quote_number || "View"}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              )}

              {/* Ready-to-share Demo Credentials after One-Click Demo */}
              {createdCredentials && (
                <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      {isAr ? "بيانات الدخول للبيئة التجريبية جاهزة للمشاركة" : "Demo Login Credentials Ready to Share"}
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `URL: ${createdCredentials.login_url}\nEmail: ${createdCredentials.admin_email}\nPassword: ${createdCredentials.admin_password}`,
                          isAr ? "كل البيانات" : "All Credentials",
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      {isAr ? "نسخ الكل" : "Copy All"}
                    </button>
                  </div>
                  <div className="grid gap-2 text-xs text-emerald-950">
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-emerald-200">
                      <span dir="ltr" className="font-mono truncate">{createdCredentials.login_url}</span>
                      <button
                        type="button"
                        onClick={() => copyText(createdCredentials.login_url, "URL")}
                        className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-emerald-200">
                      <span dir="ltr" className="font-mono">{createdCredentials.admin_email}</span>
                      <button
                        type="button"
                        onClick={() => copyText(createdCredentials.admin_email, "Email")}
                        className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-emerald-200">
                      <span dir="ltr" className="font-mono font-bold">{createdCredentials.admin_password}</span>
                      <button
                        type="button"
                        onClick={() => copyText(createdCredentials.admin_password, "Password")}
                        className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* One-Click Conversion Actions */}
              <div className="flex flex-wrap gap-2.5 border-t border-b border-slate-100 py-4">
                {selected.converted_tenant_id ? (
                  <Link
                    href={`/dashboard/companies/${selected.converted_tenant_id}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>{isAr ? "تم إنشاء الديمو — فتح الشركة" : "Demo Created — Open Company"}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                ) : canProvisionDemo ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDemoForm((v) => !v);
                      setShowQuoteForm(false);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Rocket className="h-4 w-4" />
                    {isAr ? "إنشاء بيئة تجريبية / ديمو فوراً" : "Launch Demo / Trial"}
                  </button>
                ) : null}

                {selected.converted_quotation_id ? (
                  <Link
                    href={`/dashboard/billing/quotations/${selected.converted_quotation_id}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 transition-colors"
                  >
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                    <span>{isAr ? "تم إنشاء عرض السعر — فتح العرض" : "Quotation Created — Open Quote"}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuoteForm((v) => !v);
                      setShowDemoForm(false);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <FileText className="h-4 w-4" />
                    {isAr ? "إنشاء عرض سعر B2B" : "Create B2B Quotation"}
                  </button>
                )}
              </div>

              {/* Inline Demo Launch Form */}
              {canProvisionDemo && showDemoForm && !selected.converted_tenant_id && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                  <h4 className="text-xs font-bold text-emerald-900">
                    {isAr ? "إعدادات البيئة التجريبية الفورية" : "Quick Demo Provisioning Options"}
                  </h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isAr ? "اسم مساحة العمل" : "Workspace Name"}
                      </label>
                      <input
                        type="text"
                        value={demoDisplayName}
                        onChange={(e) => setDemoDisplayName(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isAr ? "النطاق الفرعي (اختياري)" : "Subdomain Slug (Optional)"}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="auto-generated"
                        value={demoSlug}
                        onChange={(e) => setDemoSlug(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isAr ? "المدة (أيام)" : "Duration (Days)"}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={demoDuration}
                        onChange={(e) => setDemoDuration(Number(e.target.value) || 14)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isAr ? "قالب البيانات الافتراضية" : "Seed Data Template"}
                      </label>
                      <select
                        value={demoTemplate}
                        onChange={(e) => setDemoTemplate(e.target.value as typeof demoTemplate)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <option value="general">{isAr ? "عام (General)" : "General"}</option>
                        <option value="real_estate">{isAr ? "عقارات (Real Estate)" : "Real Estate"}</option>
                        <option value="trading">{isAr ? "تجارة (Trading)" : "Trading"}</option>
                        <option value="services">{isAr ? "خدمات (Services)" : "Services"}</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isAr ? "الباقة" : "Plan"}
                      </label>
                      <select
                        value={demoPlanId}
                        onChange={(e) => setDemoPlanId(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">{isAr ? "الباقة الافتراضية النشطة" : "Default Active Plan"}</option>
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.display_name} ({p.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleConvertDemo()}
                      disabled={convertingDemo}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      {convertingDemo ? (isAr ? "جاري الإنشاء..." : "Provisioning...") : isAr ? "تأكيد إنشاء الديمو" : "Provision Demo Now"}
                    </button>
                  </div>
                </div>
              )}

              {/* Inline Quotation Conversion Form */}
              {showQuoteForm && !selected.converted_quotation_id && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                  <h4 className="text-xs font-bold text-blue-900">
                    {isAr ? "تحويل الطلب إلى عرض سعر B2B" : "Generate B2B Quotation from Inquiry"}
                  </h4>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">{isAr ? "الباقة" : "Plan"}</label>
                      <select
                        value={quotePlanId}
                        onChange={(e) => setQuotePlanId(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">{isAr ? "تلقائي" : "Auto"}</option>
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.display_name} ({p.monthly_price} {p.currency_code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isAr ? "دورة الفوترة" : "Billing Cycle"}
                      </label>
                      <select
                        value={quoteCycle}
                        onChange={(e) => setQuoteCycle(e.target.value as typeof quoteCycle)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <option value="MONTHLY">{isAr ? "شهري" : "Monthly"}</option>
                        <option value="YEARLY">{isAr ? "سنوي" : "Yearly"}</option>
                        <option value="CUSTOM">{isAr ? "مخصص" : "Custom"}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {isAr ? "ضريبة القيمة المضافة %" : "VAT %"}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={quoteTaxRate}
                        onChange={(e) => setQuoteTaxRate(Number(e.target.value) || 0)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleConvertQuotation()}
                      disabled={convertingQuote}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      {convertingQuote ? (isAr ? "جاري الإنشاء..." : "Creating...") : isAr ? "إنشاء عرض السعر الآن" : "Create Quotation"}
                    </button>
                  </div>
                </div>
              )}

              {/* Status & Internal Notes Editor */}
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isAr ? "تحديث حالة الطلب" : "Inquiry Status"}
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as InquiryStatus)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800"
                    >
                      {(Object.keys(STATUS_LABELS) as InquiryStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {isAr ? STATUS_LABELS[st].ar : STATUS_LABELS[st].en}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAr ? "ملاحظات فريق المنصة الداخلية" : "Internal Provider Notes"}
                  </label>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder={isAr ? "أضف ملخص المكالمة أو خطوات المتابعة..." : "Add call summary or follow-up notes..."}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="btn-outline"
                  >
                    {isAr ? "إغلاق" : "Close"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveDetail()}
                    disabled={savingDetail}
                    className="btn-primary"
                  >
                    {savingDetail ? (isAr ? "جاري الحفظ..." : "Saving...") : isAr ? "حفظ التحديثات" : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
