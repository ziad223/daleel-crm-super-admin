"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Printer,
  Rocket,
  CheckCircle2,
  XCircle,
  Send,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatProviderError, providerGet, providerSend } from "@/lib/provider-api";
import { formatMoney, type PlatformBrandIdentity } from "@/lib/format";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";
import { Modal } from "@/components/ui/Modal";

type QuotationDetail = {
  id: string;
  quote_number: string;
  tenant_id: string | null;
  tenant_display_name: string | null;
  tenant_slug: string | null;
  prospect_company_name: string;
  prospect_contact_name: string | null;
  prospect_email: string | null;
  status: string;
  plan_id: string | null;
  plan_code: string | null;
  plan_name: string | null;
  billing_cycle: string;
  duration_days: number | null;
  currency_code: string;
  subtotal: string;
  discount_amount: string;
  tax_rate_percent: string;
  tax_amount: string;
  total_amount: string;
  valid_until: string | null;
  converted_invoice_id: string | null;
  included_features: Record<string, boolean>;
  custom_limits: Record<string, number | string>;
  notes: string | null;
  terms: string | null;
  items: Array<{
    id: string;
    item_type: string;
    description: string;
    quantity: string;
    unit_price: string;
    line_total: string;
  }>;
  created_at: string;
};

type CompanyOption = {
  id: string;
  display_name: string;
  slug: string;
};

export default function ProviderQuotationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const [quote, setQuote] = useState<QuotationDetail | null>(null);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [brand, setBrand] = useState<PlatformBrandIdentity>({
    brand_name_ar: "نضيد CRM",
    brand_name_en: "Nadheed CRM",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [isConvertOpen, setIsConvertOpen] = useState(false);
  const [convertTenantId, setConvertTenantId] = useState("");
  const [applyEntitlements, setApplyEntitlements] = useState(true);
  const [dueDate, setDueDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, cRes, cmsRes] = await Promise.all([
        providerGet<{ data: QuotationDetail }>(`/api/v1/provider/quotations/${params.id}`),
        providerGet<{ data: CompanyOption[] }>("/api/v1/super/companies?per_page=100").catch(() => ({
          data: [] as CompanyOption[],
        })),
        providerGet<{ data: { cms?: { brand?: Partial<PlatformBrandIdentity> } } }>("/api/v1/super/marketing/cms").catch(() => null),
      ]);
      setQuote(qRes.data);
      setCompanies(cRes.data ?? []);
      const b = cmsRes?.data?.cms?.brand;
      if (b?.brand_name_ar || b?.brand_name_en) {
        setBrand({
          brand_name_ar: b.brand_name_ar || "نضيد CRM",
          brand_name_en: b.brand_name_en || "Nadheed CRM",
        });
      }
      setConvertTenantId(qRes.data.tenant_id ?? cRes.data?.[0]?.id ?? "");
      setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تحميل العرض.",
          en: "Failed to load quotation.",
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [params.id, locale]);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeStatus(nextStatus: string) {
    if (!quote || busy) return;
    setBusy(true);
    try {
      const res = await providerSend<{ data: QuotationDetail }>(
        `/api/v1/provider/quotations/${quote.id}`,
        "PATCH",
        { status: nextStatus },
      );
      setQuote(res.data);
      toast.success(t("تم تحديث حالة عرض السعر.", "Quotation status updated."));
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تحديث الحالة.",
          en: "Failed to update status.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConvert(e: FormEvent) {
    e.preventDefault();
    if (!quote || busy) return;
    setBusy(true);
    try {
      const res = await providerSend<{ data: { id: string } }>(
        `/api/v1/provider/quotations/${quote.id}/convert`,
        "POST",
        {
          tenant_id: convertTenantId,
          apply_plan_entitlements: applyEntitlements,
          issue_immediately: true,
          due_date: dueDate || null,
        },
      );
      toast.success(
        applyEntitlements
          ? t(
              "تم إصدار الفاتورة وتفعيل الباقة والمزايا للشركة فورًا!",
              "Invoice created and company plan entitlements activated immediately!",
            )
          : t("تم تحويل العرض إلى فاتورة اشتراك بنجاح.", "Converted to subscription invoice."),
      );
      setIsConvertOpen(false);
      router.push(`/dashboard/billing/invoices/${res.data.id}`);
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تحويل العرض.",
          en: "Conversion failed.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading || !quote) {
    return <div className="stat-card h-64 animate-pulse" />;
  }

  const BackIcon = ar ? ArrowRight : ArrowLeft;

  return (
    <section className="space-y-6">
      {/* Action Toolbar (Hidden in Print) */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/billing/quotations" className="btn-outline btn-sm">
            <BackIcon className="w-4 h-4" />
            <span>{t("العودة للعروض", "Back")}</span>
          </Link>
          <StatusBadge status={quote.status} dot />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quote.status === "DRAFT" && (
            <button type="button" disabled={busy} onClick={() => void changeStatus("SENT")} className="btn-outline btn-sm">
              <Send className="w-3.5 h-3.5" />
              <span>{t("اعتماد كمرسل", "Mark Sent")}</span>
            </button>
          )}
          {(quote.status === "SENT" || quote.status === "DRAFT") && (
            <button type="button" disabled={busy} onClick={() => void changeStatus("ACCEPTED")} className="btn-outline btn-sm">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t("تحديد كمقبول", "Mark Accepted")}</span>
            </button>
          )}
          {quote.status !== "CONVERTED" && quote.status !== "REJECTED" && (
            <button type="button" disabled={busy} onClick={() => void changeStatus("REJECTED")} className="btn-outline btn-sm">
              <XCircle className="w-3.5 h-3.5 text-rose-600" />
              <span>{t("رفض", "Reject")}</span>
            </button>
          )}
          <button type="button" onClick={() => window.print()} className="btn-outline btn-sm">
            <Printer className="w-3.5 h-3.5" />
            <span>{t("طباعة / PDF", "Print / PDF")}</span>
          </button>

          {quote.converted_invoice_id ? (
            <Link href={`/dashboard/billing/invoices/${quote.converted_invoice_id}`} className="btn-primary btn-sm">
              <Receipt className="w-3.5 h-3.5" />
              <span>{t("فتح الفاتورة المرتبطة", "Open Converted Invoice")}</span>
            </Link>
          ) : quote.status === "REJECTED" || quote.status === "EXPIRED" ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-500">
              <XCircle className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {quote.status === "REJECTED"
                  ? t("العرض مرفوض — التحويل غير متاح", "Rejected — Conversion Unavailable")
                  : t("العرض منتهي — التحويل غير متاح", "Expired — Conversion Unavailable")}
              </span>
            </span>
          ) : (
            <button type="button" onClick={() => setIsConvertOpen(true)} className="btn-primary btn-sm">
              <Rocket className="w-3.5 h-3.5" />
              <span>{t("تحويل لفاتورة وتفعيل الباقة", "Convert to Invoice & Auto-Activate")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Executive Printable Document */}
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body * { visibility: hidden; }
          #printable-document, #printable-document * { visibility: visible; }
          #printable-document {
            position: absolute;
            inset: 0;
            width: 100%;
            max-width: none;
            margin: 0;
            padding: 0;
            border: 0;
            box-shadow: none;
            border-radius: 0;
            background: #ffffff;
          }
        }
      `}</style>
      <div
        id="printable-document"
        className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 shadow-sm max-w-4xl mx-auto space-y-8 print:shadow-none print:border-0 print:p-0 text-start"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b-2 border-slate-900">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-emerald-600 font-bold text-sm tracking-wider uppercase">
              <span>{ar ? brand.brand_name_ar : brand.brand_name_en}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {t("عرض سعر اشتراك مؤسسي", "COMMERCIAL SUBSCRIPTION QUOTATION")}
            </h1>
            <p className="text-xs text-slate-500">
              {t("تاريخ الإصدار:", "Issued:")} {new Date(quote.created_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}
            </p>
          </div>
          <div className="sm:text-end space-y-1">
            <div className="text-xs font-semibold text-slate-500">{t("رقم عرض السعر", "Quote Number")}</div>
            <div className="text-xl font-mono font-bold text-slate-900">{quote.quote_number}</div>
            {quote.valid_until && (
              <div className="text-xs text-amber-700 font-semibold">
                {t("صالح حتى:", "Valid Until:")} {quote.valid_until}
              </div>
            )}
          </div>
        </div>

        {/* Client & Plan Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 p-4 space-y-1">
            <div className="text-xs font-bold uppercase text-slate-400">{t("موجّه إلى", "Prepared For")}</div>
            <div className="text-base font-bold text-slate-900">
              {quote.tenant_display_name || quote.prospect_company_name}
            </div>
            {quote.prospect_contact_name && <div className="text-sm text-slate-600">{quote.prospect_contact_name}</div>}
            {quote.prospect_email && <div className="text-xs font-mono text-slate-500">{quote.prospect_email}</div>}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-1">
            <div className="text-xs font-bold uppercase text-slate-400">{t("تفاصيل الاشتراك", "Subscription Scope")}</div>
            <div className="text-base font-bold text-slate-900">
              {quote.plan_name ?? t("باقة مخصصة", "Custom Enterprise Package")}
            </div>
            <div className="text-sm text-slate-600">
              {t("الدورة:", "Cycle:")} {quote.billing_cycle}
              {quote.duration_days ? ` (${quote.duration_days} ${t("يوم", "days")})` : ""}
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-200 text-slate-600 text-xs uppercase">
                <th className="py-3 text-start">#</th>
                <th className="py-3 text-start">{t("البند / البيان", "Description")}</th>
                <th className="py-3 text-center">{t("الكمية", "Qty")}</th>
                <th className="py-3 text-end">{t("سعر الوحدة", "Unit Price")}</th>
                <th className="py-3 text-end">{t("الإجمالي", "Line Total")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {quote.items.map((item, index) => (
                <tr key={item.id}>
                  <td className="py-3.5 text-slate-400 font-mono">{index + 1}</td>
                  <td className="py-3.5">
                    <span className="font-semibold text-slate-900">{item.description}</span>
                    <span className="ms-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {item.item_type}
                    </span>
                  </td>
                  <td className="py-3.5 text-center font-mono">{item.quantity}</td>
                  <td className="py-3.5 text-end font-mono" dir="ltr">
                    {formatMoney(item.unit_price, quote.currency_code, locale)}
                  </td>
                  <td className="py-3.5 text-end font-mono font-bold text-slate-900" dir="ltr">
                    {formatMoney(item.line_total, quote.currency_code, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Summary */}
        <div className="flex justify-end">
          <div className="w-full sm:w-80 space-y-2 rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">{t("المجموع الفرعي", "Subtotal")}</span>
              <span className="font-mono font-semibold" dir="ltr">
                {formatMoney(quote.subtotal, quote.currency_code, locale)}
              </span>
            </div>
            {Number.parseFloat(quote.discount_amount) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>{t("الخصم", "Discount")}</span>
                <span className="font-mono" dir="ltr">
                  -{formatMoney(quote.discount_amount, quote.currency_code, locale)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-600">
                {t("الضريبة", "Tax")} ({quote.tax_rate_percent}%)
              </span>
              <span className="font-mono" dir="ltr">
                {formatMoney(quote.tax_amount, quote.currency_code, locale)}
              </span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-slate-300 text-base font-extrabold text-slate-900">
              <span>{t("الإجمالي المستحق", "Total Amount")}</span>
              <span className="font-mono" dir="ltr">
                {formatMoney(quote.total_amount, quote.currency_code, locale)}
              </span>
            </div>
          </div>
        </div>

        {/* Notes & Terms */}
        {(quote.notes || quote.terms) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100 text-xs text-slate-600">
            {quote.notes && (
              <div>
                <div className="font-bold text-slate-800 mb-1">{t("ملاحظات", "Notes")}</div>
                <p className="whitespace-pre-line">{quote.notes}</p>
              </div>
            )}
            {quote.terms && (
              <div>
                <div className="font-bold text-slate-800 mb-1">{t("الشروط والأحكام", "Terms & Conditions")}</div>
                <p className="whitespace-pre-line">{quote.terms}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Convert Modal */}
      <Modal
        isOpen={isConvertOpen}
        onClose={() => !busy && setIsConvertOpen(false)}
        title={t("تحويل العرض إلى فاتورة وتفعيل الباقة", "Convert Quote to Subscription Invoice")}
        maxWidth="lg"
      >
        <form onSubmit={(e) => void handleConvert(e)} className="space-y-4">
          <FormField
            label={t("الشركة المستهدفة بالفاتورة والتفعيل", "Target Company")}
            htmlFor="conv-tenant"
            required
          >
            <select
              id="conv-tenant"
              required
              className="input"
              value={convertTenantId}
              onChange={(e) => setConvertTenantId(e.target.value)}
            >
              <option value="">{t("— اختر الشركة —", "— Select Company —")}</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.display_name} ({c.slug})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={t("تاريخ استحقاق الفاتورة", "Invoice Due Date")} htmlFor="conv-due">
            <input
              id="conv-due"
              type="date"
              dir="ltr"
              className="input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </FormField>

          <label className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs font-semibold text-emerald-950 cursor-pointer">
            <input
              type="checkbox"
              checked={applyEntitlements}
              onChange={(e) => setApplyEntitlements(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              {t(
                "تفعيل الباقة والمدة والسعر المتفق عليه واستثناءات المزايا والحدود المضمنة في العرض تلقائيًا فور الإصدار.",
                "Automatically activate the quoted plan, duration, agreed price, feature overrides, and quota limits immediately.",
              )}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setIsConvertOpen(false)} className="btn-outline">
              {t("إلغاء", "Cancel")}
            </button>
            <button type="submit" disabled={busy || !convertTenantId} className="btn-primary">
              <Rocket className="w-4 h-4" />
              <span>{busy ? t("جارٍ التحويل...", "Converting...") : t("إصدار الفاتورة والتفعيل", "Convert & Activate")}</span>
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
