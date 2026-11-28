"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Printer,
  Banknote,
  Ban,
  Send,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatProviderError, providerGet, providerSend } from "@/lib/provider-api";
import { formatMoney, type PlatformBrandIdentity } from "@/lib/format";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FormField } from "@/components/ui/FormField";
import { Modal } from "@/components/ui/Modal";

type InvoiceDetail = {
  id: string;
  invoice_number: string;
  tenant_id: string;
  tenant_display_name: string | null;
  tenant_legal_name: string | null;
  tenant_slug: string | null;
  source_quote_number: string | null;
  status: string;
  plan_name: string | null;
  billing_cycle: string;
  period_starts_at: string | null;
  period_ends_at: string | null;
  currency_code: string;
  subtotal: string;
  discount_amount: string;
  tax_rate_percent: string;
  tax_amount: string;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
  due_date: string | null;
  issued_at: string | null;
  paid_at: string | null;
  entitlements_applied_at: string | null;
  notes: string | null;
  items: Array<{
    id: string;
    item_type: string;
    description: string;
    quantity: string;
    unit_price: string;
    line_total: string;
  }>;
  payments: Array<{
    id: string;
    amount: string;
    payment_method: string;
    reference_no: string | null;
    paid_at: string;
    notes: string | null;
  }>;
  created_at: string;
};

export default function ProviderInvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const [inv, setInv] = useState<InvoiceDetail | null>(null);
  const [brand, setBrand] = useState<PlatformBrandIdentity>({
    brand_name_ar: "نضيد CRM",
    brand_name_en: "Nadheed CRM",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [isPayOpen, setIsPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("BANK_TRANSFER");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [autoActivate, setAutoActivate] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, cmsRes] = await Promise.all([
        providerGet<{ data: InvoiceDetail }>(`/api/v1/provider/invoices/${params.id}`),
        providerGet<{ data: { cms?: { brand?: Partial<PlatformBrandIdentity> } } }>("/api/v1/super/marketing/cms").catch(() => null),
      ]);
      setInv(res.data);
      setPayAmount(res.data.balance_due);
      const b = cmsRes?.data?.cms?.brand;
      if (b?.brand_name_ar || b?.brand_name_en) {
        setBrand({
          brand_name_ar: b.brand_name_ar || "نضيد CRM",
          brand_name_en: b.brand_name_en || "Nadheed CRM",
        });
      }
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تحميل الفاتورة.",
          en: "Failed to load invoice.",
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [params.id, locale]);

  useEffect(() => {
    void load();
  }, [load]);

  async function issueInvoice() {
    if (!inv || busy) return;
    setBusy(true);
    try {
      const res = await providerSend<{ data: InvoiceDetail }>(
        `/api/v1/provider/invoices/${inv.id}/issue`,
        "POST",
        {},
      );
      setInv(res.data);
      toast.success(t("تم إصدار الفاتورة رسميًا.", "Invoice issued."));
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر إصدار الفاتورة.",
          en: "Failed to issue invoice.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!inv || busy) return;
    setBusy(true);
    try {
      const res = await providerSend<{ data: InvoiceDetail }>(
        `/api/v1/provider/invoices/${inv.id}/payments`,
        "POST",
        {
          amount: Number.parseFloat(payAmount || "0"),
          payment_method: payMethod,
          reference_no: payRef.trim() || null,
          notes: payNotes.trim() || null,
          apply_plan_entitlements: autoActivate,
        },
      );
      setInv(res.data);
      setPayAmount(res.data.balance_due);
      setPayRef("");
      setPayNotes("");
      setIsPayOpen(false);
      toast.success(t("تم تسجيل الدفعة وتحديث الاشتراك بنجاح.", "Payment recorded successfully."));
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر تسجيل الدفعة.",
          en: "Failed to record payment.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  async function voidInvoice() {
    if (!inv || busy) return;
    if (!window.confirm(t("هل أنت متأكد من إلغاء هذه الفاتورة؟", "Void this invoice?"))) return;
    setBusy(true);
    try {
      const res = await providerSend<{ data: InvoiceDetail }>(
        `/api/v1/provider/invoices/${inv.id}/void`,
        "POST",
        { notes: "Voided by Super Admin" },
      );
      setInv(res.data);
      toast.success(t("تم إلغاء الفاتورة.", "Invoice voided."));
    } catch (err) {
      toast.error(
        formatProviderError(err, locale, {
          ar: "تعذر إلغاء الفاتورة.",
          en: "Failed to void invoice.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading || !inv) {
    return <div className="stat-card h-64 animate-pulse" />;
  }

  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const canPay = inv.status !== "PAID" && inv.status !== "VOID" && Number.parseFloat(inv.balance_due) > 0;

  return (
    <section className="space-y-6">
      {/* Toolbar */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/dashboard/billing/invoices" className="btn-outline btn-sm">
            <BackIcon className="w-4 h-4" />
            <span>{t("العودة للفواتير", "Back")}</span>
          </Link>
          <StatusBadge status={inv.status} dot />
          {inv.entitlements_applied_at && (
            <StatusBadge variant="success" label={t("تم تطبيق تفعيل الباقة", "Entitlements Activated")} />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {inv.status === "DRAFT" && (
            <button type="button" disabled={busy} onClick={() => void issueInvoice()} className="btn-outline btn-sm">
              <Send className="w-3.5 h-3.5" />
              <span>{t("إصدار الفاتورة", "Issue Invoice")}</span>
            </button>
          )}
          {canPay && (
            <button type="button" onClick={() => setIsPayOpen(true)} className="btn-primary btn-sm">
              <Banknote className="w-3.5 h-3.5" />
              <span>{t("تسجيل سداد", "Record Payment")}</span>
            </button>
          )}
          {inv.status !== "PAID" && inv.status !== "VOID" && Number.parseFloat(inv.paid_amount) === 0 && (
            <button type="button" disabled={busy} onClick={() => void voidInvoice()} className="btn-outline btn-sm text-rose-600">
              <Ban className="w-3.5 h-3.5" />
              <span>{t("إلغاء الفاتورة", "Void")}</span>
            </button>
          )}
          <button type="button" onClick={() => window.print()} className="btn-outline btn-sm">
            <Printer className="w-3.5 h-3.5" />
            <span>{t("طباعة / PDF", "Print")}</span>
          </button>
        </div>
      </div>

      {/* Printable Invoice */}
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
            <div className="text-emerald-600 font-bold text-sm tracking-wider uppercase">
              {ar ? brand.brand_name_ar : brand.brand_name_en}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {t("فاتورة اشتراك خدمات سحابية", "SUBSCRIPTION TAX INVOICE")}
            </h1>
            {inv.source_quote_number && (
              <p className="text-xs text-slate-500">
                {t("مرجع عرض السعر:", "Source Quote:")} <span className="font-mono">{inv.source_quote_number}</span>
              </p>
            )}
          </div>
          <div className="sm:text-end space-y-1">
            <div className="text-xs font-semibold text-slate-500">{t("رقم الفاتورة", "Invoice Number")}</div>
            <div className="text-xl font-mono font-bold text-slate-900">{inv.invoice_number}</div>
            {inv.due_date && (
              <div className="text-xs font-semibold text-slate-600">
                {t("تاريخ الاستحقاق:", "Due Date:")} {inv.due_date}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 p-4 space-y-1">
            <div className="text-xs font-bold uppercase text-slate-400">{t("فاتورة إلى", "Billed To")}</div>
            <div className="text-base font-bold text-slate-900">{inv.tenant_legal_name || inv.tenant_display_name}</div>
            <div className="text-xs font-mono text-slate-500">{inv.tenant_slug}</div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-1">
            <div className="text-xs font-bold uppercase text-slate-400">{t("فترة الاشتراك", "Subscription Period")}</div>
            <div className="text-base font-bold text-slate-900">{inv.plan_name ?? "Custom Subscription"}</div>
            <div className="text-xs text-slate-600 font-mono" dir="ltr">
              {inv.period_starts_at ?? "—"} → {inv.period_ends_at ?? "—"} ({inv.billing_cycle})
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-200 text-slate-600 text-xs uppercase">
                <th className="py-3 text-start">#</th>
                <th className="py-3 text-start">{t("البيان", "Description")}</th>
                <th className="py-3 text-center">{t("الكمية", "Qty")}</th>
                <th className="py-3 text-end">{t("سعر الوحدة", "Unit Price")}</th>
                <th className="py-3 text-end">{t("الإجمالي", "Total")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inv.items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-3.5 text-slate-400 font-mono">{idx + 1}</td>
                  <td className="py-3.5 font-semibold text-slate-900">{item.description}</td>
                  <td className="py-3.5 text-center font-mono">{item.quantity}</td>
                  <td className="py-3.5 text-end font-mono" dir="ltr">
                    {formatMoney(item.unit_price, inv.currency_code, locale)}
                  </td>
                  <td className="py-3.5 text-end font-mono font-bold text-slate-900" dir="ltr">
                    {formatMoney(item.line_total, inv.currency_code, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full sm:w-80 space-y-2 rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">{t("المجموع الفرعي", "Subtotal")}</span>
              <span className="font-mono" dir="ltr">
                {formatMoney(inv.subtotal, inv.currency_code, locale)}
              </span>
            </div>
            {Number.parseFloat(inv.discount_amount) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>{t("الخصم", "Discount")}</span>
                <span className="font-mono" dir="ltr">
                  -{formatMoney(inv.discount_amount, inv.currency_code, locale)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-600">{t("الضريبة", "Tax")} ({inv.tax_rate_percent}%)</span>
              <span className="font-mono" dir="ltr">
                {formatMoney(inv.tax_amount, inv.currency_code, locale)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-300 font-bold text-slate-900">
              <span>{t("الإجمالي", "Total")}</span>
              <span className="font-mono" dir="ltr">
                {formatMoney(inv.total_amount, inv.currency_code, locale)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>{t("المدفوع", "Paid")}</span>
              <span className="font-mono" dir="ltr">
                {formatMoney(inv.paid_amount, inv.currency_code, locale)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-300 text-base font-extrabold text-slate-900">
              <span>{t("الرصيد المتبقي", "Balance Due")}</span>
              <span className="font-mono" dir="ltr">
                {formatMoney(inv.balance_due, inv.currency_code, locale)}
              </span>
            </div>
          </div>
        </div>

        {/* Payments Ledger */}
        {inv.payments.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">{t("سجل الدفعات المسجلة", "Recorded Payments")}</h3>
            <div className="space-y-2">
              {inv.payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-slate-900">{p.payment_method}</span>
                    {p.reference_no && <span className="font-mono text-slate-600">#{p.reference_no}</span>}
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-slate-500">{new Date(p.paid_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}</span>
                    <span className="font-mono font-bold text-emerald-800" dir="ltr">
                      {formatMoney(p.amount, inv.currency_code, locale)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      <Modal
        isOpen={isPayOpen}
        onClose={() => !busy && setIsPayOpen(false)}
        title={t("تسجيل دفعة سداد للفاتورة", "Record Invoice Payment")}
        maxWidth="md"
      >
        <form onSubmit={(e) => void handleRecordPayment(e)} className="space-y-4">
          <FormField label={t("المبلغ المسدد", "Payment Amount")} htmlFor="py-amt" required>
            <input
              id="py-amt"
              type="number"
              required
              min="0.01"
              max={inv.balance_due}
              step="0.01"
              dir="ltr"
              className="input font-mono"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
          </FormField>

          <FormField label={t("طريقة الدفع", "Payment Method")} htmlFor="py-method">
            <select id="py-method" className="input" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="BANK_TRANSFER">{t("تحويل بنكي", "Bank Transfer")}</option>
              <option value="ONLINE">{t("دفع إلكتروني", "Online Gateway")}</option>
              <option value="CARD">{t("بطاقة ائتمانية", "Card")}</option>
              <option value="CASH">{t("نقدي", "Cash")}</option>
              <option value="OTHER">{t("أخرى", "Other")}</option>
            </select>
          </FormField>

          <FormField label={t("رقم المرجع / الحوالة", "Transfer Reference #")} htmlFor="py-ref">
            <input id="py-ref" dir="ltr" className="input font-mono" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
          </FormField>

          <FormField label={t("ملاحظات", "Notes")} htmlFor="py-notes">
            <input id="py-notes" className="input" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
          </FormField>

          {!inv.entitlements_applied_at && (
            <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs font-semibold text-emerald-950 cursor-pointer">
              <input type="checkbox" checked={autoActivate} onChange={(e) => setAutoActivate(e.target.checked)} />
              <span>
                {t(
                  "تفعيل وتحديث باقة الشركة تلقائيًا فور تسجيل هذه الدفعة",
                  "Auto-activate company plan & entitlements upon recording this payment",
                )}
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setIsPayOpen(false)} className="btn-outline">
              {t("إلغاء", "Cancel")}
            </button>
            <button type="submit" disabled={busy} className="btn-primary">
              <span>{busy ? t("جارٍ الحفظ...", "Saving...") : t("تأكيد السداد", "Record Payment")}</span>
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
