"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  LifeBuoy,
  Search,
  RefreshCw,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Inbox,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, type ApiError } from "@/lib/provider-api";
import { enumLabel, formatDateTime, formatNumber } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

type TicketRow = {
  id: string;
  ticket_number: string;
  tenant_id: string;
  tenant_display_name: string;
  tenant_slug: string;
  tenant_is_demo: boolean;
  requester_name: string;
  requester_email: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  assignee_name: string | null;
  updated_at: string;
};

type TicketsMeta = {
  total: number;
  summary?: {
    total: number;
    open: number;
    in_progress: number;
    waiting_customer: number;
    urgent: number;
    resolved_today: number;
  };
};

type CompanyOption = { id: string; display_name: string; slug: string };

function ProviderSupportTicketsContent() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);
  const searchParams = useSearchParams();

  const [items, setItems] = useState<TicketRow[]>([]);
  const [meta, setMeta] = useState<TicketsMeta>({ total: 0 });
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [tenantFilter, setTenantFilter] = useState(searchParams.get("tenant_id") ?? "");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ per_page: "50" });
      if (tenantFilter) params.set("tenant_id", tenantFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (priorityFilter) params.set("priority", priorityFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      if (search.trim()) params.set("q", search.trim());

      const [tRes, cRes] = await Promise.all([
        providerGet<{ data: TicketRow[]; meta: TicketsMeta }>(`/api/v1/provider/tickets?${params.toString()}`),
        providerGet<{ data: CompanyOption[] }>("/api/v1/super/companies?per_page=100").catch(() => ({
          data: [] as CompanyOption[],
        })),
      ]);
      setItems(tRes.data ?? []);
      setMeta(tRes.meta ?? { total: 0 });
      setCompanies(cRes.data ?? []);
    } catch (err) {
      toast.error((err as ApiError).message || t("تعذر تحميل تذاكر الدعم.", "Failed to load support tickets."));
    } finally {
      setLoading(false);
    }
  }, [tenantFilter, statusFilter, priorityFilter, categoryFilter, search, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(timer);
  }, [load]);

  const summary = meta.summary ?? {
    total: 0,
    open: 0,
    in_progress: 0,
    waiting_customer: 0,
    urgent: 0,
    resolved_today: 0,
  };

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<LifeBuoy className="w-5 h-5" />}
        title={t("مركز الدعم الفني وتذاكر الشركات", "Technical Support & Ticketing Center")}
        subtitle={t(
          "إدارة طلبات الدعم الفني الواردة من الشركات بمعزل تام عن بياناتها التشغيلية، مع دعم الملاحظات الداخلية للفريق.",
          "Manage incoming tenant support requests with non-PII diagnostics, screenshot previews, and internal team notes.",
        )}
        actions={
          <button type="button" onClick={() => void load()} disabled={loading} className="btn-outline">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>{t("تحديث", "Refresh")}</span>
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-stretch gap-4">
        <StatCard
          label={t("تذاكر مفتوحة جديدة", "Open Tickets")}
          value={formatNumber(summary.open, locale, { isolate: false })}
          tone="primary"
          icon={<Inbox className="w-5 h-5" />}
        />
        <StatCard
          label={t("قيد المعالجة", "In Progress")}
          value={formatNumber(summary.in_progress, locale, { isolate: false })}
          tone="blue"
          icon={<Clock className="w-5 h-5" />}
        />
        <StatCard
          label={t("بانتظار رد العميل", "Waiting Customer")}
          value={formatNumber(summary.waiting_customer, locale, { isolate: false })}
          tone="amber"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
        <StatCard
          label={t("تذاكر عاجلة", "Urgent Priority")}
          value={formatNumber(summary.urgent, locale, { isolate: false })}
          tone="rose"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 items-center gap-3">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("بحث برقم التذكرة أو الموضوع أو الشركة...", "Search ticket #, subject, company...")}
            className="input ps-10"
          />
        </div>

        <select
          aria-label={t("تصفية حسب الشركة", "Filter by company")}
          value={tenantFilter}
          onChange={(e) => setTenantFilter(e.target.value)}
          className="input"
        >
          <option value="">{t("جميع الشركات", "All Companies")}</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name}
            </option>
          ))}
        </select>

        <select
          aria-label={t("تصفية حسب الحالة", "Filter by status")}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input"
        >
          <option value="">{t("جميع الحالات", "All Statuses")}</option>
          {(["OPEN", "IN_PROGRESS", "WAITING_CUSTOMER", "RESOLVED", "CLOSED"] as const).map((code) => (
            <option key={code} value={code}>
              {enumLabel("ticket_status", code, locale)}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            aria-label={t("تصفية حسب الأولوية", "Filter by priority")}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="input flex-1"
          >
            <option value="">{t("الأولوية", "Priority")}</option>
            {(["URGENT", "HIGH", "MEDIUM", "LOW"] as const).map((code) => (
              <option key={code} value={code}>
                {enumLabel("ticket_priority", code, locale)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("تصفية حسب التصنيف", "Filter by category")}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input flex-1"
          >
            <option value="">{t("التصنيف", "Category")}</option>
            {(["TECHNICAL", "BILLING", "FEATURE_REQUEST", "ACCESS_ROLES", "OTHER"] as const).map((code) => (
              <option key={code} value={code}>
                {enumLabel("ticket_category", code, locale)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {items.length === 0 && !loading ? (
          <EmptyState
            isSearch={Boolean(search || tenantFilter || statusFilter || priorityFilter || categoryFilter)}
            searchQuery={search}
            title={t("لا توجد تذاكر دعم فني مطابقة", "No support tickets found")}
            description={t("ستظهر هنا جميع طلبات الدعم الفني الواردة من لوحات تحكم الشركات.", "Support requests opened by company staff appear here.")}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("رقم التذكرة", "Ticket #")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الموضوع والعميل", "Subject & Company")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("التصنيف", "Category")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الأولوية", "Priority")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("الحالة", "Status")}</th>
                  <th className="px-5 py-3.5 text-start whitespace-nowrap">{t("آخر تحديث", "Updated")}</th>
                  <th className="px-5 py-3.5 text-end whitespace-nowrap">{t("متابعة", "Open")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((tk) => (
                  <tr key={tk.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                      <bdi dir="ltr">{tk.ticket_number}</bdi>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{tk.subject}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span>{tk.tenant_display_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tk.requester_name}</span>
                        {tk.requester_email && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-400">
                              <bdi dir="ltr">{tk.requester_email}</bdi>
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {enumLabel("ticket_category", tk.category, locale)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <StatusBadge
                        variant={
                          tk.priority === "URGENT"
                            ? "danger"
                            : tk.priority === "HIGH"
                              ? "warning"
                              : tk.priority === "MEDIUM"
                                ? "info"
                                : "neutral"
                        }
                        label={enumLabel("ticket_priority", tk.priority, locale)}
                      />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <StatusBadge status={tk.status} dot />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      <span className="ltr-nums font-mono">
                        {formatDateTime(tk.updated_at, locale)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-end whitespace-nowrap">
                      <Link
                        href={`/dashboard/tickets/${tk.id}`}
                        className="btn-outline btn-sm inline-flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{t("فتح التذكرة", "Open")}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default function ProviderSupportTicketsPage() {
  return (
    <Suspense fallback={<div className="stat-card h-64 animate-pulse" />}>
      <ProviderSupportTicketsContent />
    </Suspense>
  );
}
