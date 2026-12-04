"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileSearch,
  Search,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet } from "@/lib/provider-api";
import { enumLabel, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

type EventRow = {
  id: string;
  occurred_at: string;
  event_type: string;
  outcome: string;
  target_type: string;
  target_id?: string | null;
};

const AUDIT_EVENT_LABELS: Record<string, { ar: string; en: string }> = {
  "provider.settings.currency_updated": {
    ar: "تحديث إعدادات عملة المنصة",
    en: "Platform Currency Settings Updated",
  },
  "provider.invoice.created": {
    ar: "إصدار فاتورة اشتراك",
    en: "Subscription Invoice Created",
  },
  "provider.invoice.payment_recorded": {
    ar: "تسجيل دفعة فاتورة اشتراك",
    en: "Invoice Payment Recorded",
  },
  "provider.invoice.voided": {
    ar: "إلغاء فاتورة اشتراك",
    en: "Subscription Invoice Voided",
  },
  "provider.quotation.created": {
    ar: "إنشاء عرض سعر B2B",
    en: "B2B Quotation Created",
  },
  "provider.quotation.converted": {
    ar: "تحويل عرض سعر إلى فاتورة",
    en: "Quotation Converted to Invoice",
  },
  "subscription.plan_changed": {
    ar: "تغيير باقة اشتراك شركة",
    en: "Subscription Plan Changed",
  },
  "provider.tenant.plan_changed": {
    ar: "تغيير باقة الشركة",
    en: "Tenant Plan Changed",
  },
  "provider.subscription.assigned": {
    ar: "تعيين اشتراك شركة",
    en: "Company Subscription Assigned",
  },
  "provider.subscription.renewed": {
    ar: "تجديد اشتراك شركة",
    en: "Company Subscription Renewed",
  },
  "tenant.provisioning.executed": {
    ar: "إنشاء وتهيئة مساحة عمل شركة",
    en: "Tenant Workspace Provisioned",
  },
  "provider.provisioned": {
    ar: "إنشاء شركة جديدة من لوحة المزوّد",
    en: "Company Provisioned by Provider",
  },
  "provider.tenant.suspended": {
    ar: "تعليق حساب شركة",
    en: "Tenant Workspace Suspended",
  },
  "provider.tenant.reactivated": {
    ar: "إعادة تفعيل حساب شركة",
    en: "Tenant Workspace Reactivated",
  },
  "provider.tenant.features_updated": {
    ar: "تحديث مزايا الشركة",
    en: "Tenant Feature Flags Updated",
  },
  "provider.tenant.limits_updated": {
    ar: "تحديث حدود واستثناءات الشركة",
    en: "Tenant Quota Overrides Updated",
  },
  "provider.plan.pricing_updated": {
    ar: "تحديث تسعير ومزايا باقة",
    en: "Plan Pricing & Limits Updated",
  },
  "provider.demo.reset": {
    ar: "إعادة تهيئة بيانات بيئة ديمو",
    en: "Demo Sandbox Reset",
  },
  "provider.converted": {
    ar: "تحويل بيئة ديمو إلى اشتراك فعلي",
    en: "Demo Converted to Live Tenant",
  },
  "provider.marketing.inquiry_converted": {
    ar: "تحويل طلب تواصل تسويقي",
    en: "Marketing Inquiry Converted",
  },
  "provider.marketing.cms_updated": {
    ar: "تحديث محتوى الموقع التسويقي",
    en: "Marketing CMS Updated",
  },
  "provider.broadcast.published": {
    ar: "نشر تعميم إداري على المنصة",
    en: "System Broadcast Published",
  },
  "provider.ticket.replied": {
    ar: "إضافة رد على تذكرة دعم",
    en: "Support Ticket Replied",
  },
  "provider.ticket.status_updated": {
    ar: "تحديث حالة تذكرة دعم",
    en: "Support Ticket Status Updated",
  },
  "provider.security.mfa_policy_updated": {
    ar: "تحديث سياسة المصادقة الثنائية",
    en: "MFA Security Policy Updated",
  },
  "provider.user.created": {
    ar: "إنشاء حساب مشرف منصة",
    en: "Platform Admin Created",
  },
  "provider.user.profile_updated": {
    ar: "تحديث ملف مشرف منصة",
    en: "Platform Admin Profile Updated",
  },
  "provider.user.disabled": {
    ar: "تعطيل حساب مشرف منصة",
    en: "Platform Admin Disabled",
  },
  "provider.user.enabled": {
    ar: "تفعيل حساب مشرف منصة",
    en: "Platform Admin Enabled",
  },
  "provider.user.password_reset": {
    ar: "إعادة تعيين كلمة مرور مشرف",
    en: "Platform Admin Password Reset",
  },
  "provider.user.mfa_reset": {
    ar: "تصفير المصادقة الثنائية لمشرف",
    en: "Platform Admin MFA Reset",
  },
  "provider.user.capability_granted": {
    ar: "منح صلاحية لمشرف منصة",
    en: "Admin Capability Granted",
  },
  "provider.user.capability_revoked": {
    ar: "سحب صلاحية من مشرف منصة",
    en: "Admin Capability Revoked",
  },
  "provider.auth.login": {
    ar: "تسجيل دخول مشرف منصة",
    en: "Platform Admin Sign-In",
  },
  "provider.auth.logout": {
    ar: "تسجيل خروج مشرف منصة",
    en: "Platform Admin Sign-Out",
  },
  "provider.auth.step_up": {
    ar: "تحقق أمني معزز",
    en: "Security Step-Up Verified",
  },
  "provider.auth.mfa_enrolled": {
    ar: "تفعيل تطبيق المصادقة الثنائية",
    en: "Authenticator MFA Enrolled",
  },
};

const AUDIT_TARGET_LABELS: Record<string, { ar: string; en: string }> = {
  tenant: { ar: "شركة (مساحة عمل)", en: "Tenant Workspace" },
  tenant_subscription: { ar: "اشتراك شركة", en: "Tenant Subscription" },
  subscription: { ar: "اشتراك شركة", en: "Subscription" },
  tenant_limit_override: { ar: "استثناء حدود شركة", en: "Tenant Limit Override" },
  provider_invoice: { ar: "فاتورة اشتراك", en: "Subscription Invoice" },
  invoice: { ar: "فاتورة اشتراك", en: "Invoice" },
  provider_quotation: { ar: "عرض سعر B2B", en: "B2B Quotation" },
  quotation: { ar: "عرض سعر", en: "Quotation" },
  support_ticket: { ar: "تذكرة دعم فني", en: "Support Ticket" },
  provider_security_settings: { ar: "إعدادات أمان المنصة", en: "Security Settings" },
  platform_settings: { ar: "إعدادات المنصة", en: "Platform Settings" },
  plan: { ar: "باقة اشتراك", en: "Subscription Plan" },
  provider_user: { ar: "مشرف منصة", en: "Platform Admin" },
  provider_admin: { ar: "مشرف منصة", en: "Platform Admin" },
  marketing_contact_inquiry: { ar: "طلب تواصل تسويقي", en: "Marketing Inquiry" },
  marketing_cms: { ar: "الموقع التسويقي", en: "Marketing CMS" },
  system_broadcast: { ar: "تعميم إداري", en: "System Broadcast" },
  approval_request: { ar: "طلب موافقة", en: "Approval Request" },
  provider_approval: { ar: "موافقة حوكمة", en: "Governance Approval" },
};

function humanizeKey(raw: string): string {
  const cleaned = raw.trim().replace(/^provider\./i, "");
  if (!cleaned) return "—";
  return cleaned
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function resolveAuditEventLabel(eventType: string, ar: boolean): string {
  const key = (eventType ?? "").trim().toLowerCase();
  const entry = AUDIT_EVENT_LABELS[key];
  if (entry) return ar ? entry.ar : entry.en;
  return humanizeKey(eventType);
}

function resolveAuditTargetLabel(targetType: string, ar: boolean): string {
  const key = (targetType ?? "").trim().toLowerCase();
  const entry = AUDIT_TARGET_LABELS[key];
  if (entry) return ar ? entry.ar : entry.en;
  return humanizeKey(targetType);
}

export default function AuditPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const [rows, setRows] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await providerGet<{ data: EventRow[] }>("/api/v1/super/audit");
      setRows(body.data);
    } catch {
      setError(
        ar ? "تعذر تحميل سجل التدقيق الأمني." : "Unable to load the security audit log.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (outcomeFilter && row.outcome.toUpperCase() !== outcomeFilter) return false;
      if (!q) return true;
      const eventLabel = resolveAuditEventLabel(row.event_type, ar);
      const targetLabel = resolveAuditTargetLabel(row.target_type, ar);
      return `${row.event_type} ${eventLabel} ${row.target_type} ${targetLabel} ${row.target_id ?? ""} ${row.outcome}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, query, outcomeFilter, ar]);

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<FileSearch className="h-5 w-5" />}
        title={ar ? "سجل التدقيق الأمني" : "Security Audit Logs"}
        subtitle={
          ar
            ? "سجل غير قابل للتعديل لكافة الأحداث الأمنية والإدارية عبر المنصة."
            : "Immutable trail of administrative, provisioning, and security events across the platform."
        }
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="btn-outline"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>{ar ? "تحديث السجل" : "Refresh"}</span>
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
        <div className="md:col-span-2 relative">
          <Search className="pointer-events-none w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            className="input ps-10"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              ar
                ? "بحث بنوع الحدث أو الكيان المستهدف…"
                : "Search by event type or target entity…"
            }
          />
        </div>

        <select
          aria-label={ar ? "تصفية حسب النتيجة" : "Filter by outcome"}
          className="input"
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value)}
        >
          <option value="">{ar ? "جميع النتائج" : "All Outcomes"}</option>
          <option value="SUCCESS">{enumLabel("audit_outcome", "SUCCESS", locale)}</option>
          <option value="DENIED">{enumLabel("audit_outcome", "DENIED", locale)}</option>
          <option value="FAILED">{enumLabel("audit_outcome", "FAILED", locale)}</option>
        </select>
      </div>

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-11 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : visibleRows.length === 0 ? (
          <EmptyState
            isSearch={Boolean(query.trim() || outcomeFilter)}
            searchQuery={query || outcomeFilter}
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "التوقيت" : "Timestamp"}</th>
                <th>{ar ? "نوع الحدث" : "Event Type"}</th>
                <th>{ar ? "الهدف" : "Target"}</th>
                <th>{ar ? "النتيجة" : "Outcome"}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id}>
                  <td className="text-xs text-slate-600">
                    <span className="ltr-nums font-mono">
                      {formatDateTime(row.occurred_at, locale)}
                    </span>
                  </td>
                  <td className="whitespace-normal">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 w-4 h-4 shrink-0 text-[var(--primary)]" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                          {resolveAuditEventLabel(row.event_type, ar)}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 select-all">
                          <bdi dir="ltr">{row.event_type}</bdi>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-normal">
                    <div className="space-y-0.5">
                      <StatusBadge
                        variant="neutral"
                        label={resolveAuditTargetLabel(row.target_type, ar)}
                      />
                      <div className="font-mono text-[11px] text-slate-400 select-all">
                        <bdi dir="ltr">
                          {row.target_id ? `${row.target_type} · ${row.target_id}` : row.target_type}
                        </bdi>
                      </div>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={row.outcome} dot />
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
