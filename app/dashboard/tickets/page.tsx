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
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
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
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t("تذاكر مفتوحة جديدة", "Open Tickets")}
          value={summary.open}
          tone="primary"
          icon={<Inbox className="w-5 h-5" />}
        />
        <StatCard
          label={t("قيد المعالجة", "In Progress")}
          value={summary.in_progress}
          tone="blue"
          icon={<Clock className="w-5 h-5" />}
        />
        <StatCard
          label={t("بانتظار رد العميل", "Waiting Customer")}
          value={summary.waiting_customer}
          tone="amber"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
        <StatCard
          label={t("عاجلة (URGENT)", "Urgent Priority")}
          value={summary.urgent}
          tone="rose"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("بحث برقم التذكرة أو الموضوع أو الشركة...", "Search ticket #, subject, company...")}
            className="input ps-10"
          />
        </div>

        <select value={tenantFilter} onChange={(e) => setTenantFilter(e.target.value)} className="input">
          <option value="">{t("جميع الشركات", "All Companies")}</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name}
            </option>
          ))}
        </select>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input">
          <option value="">{t("جميع الحالات", "All Statuses")}</option>
          <option value="OPEN">{t("مفتوحة (OPEN)", "Open")}</option>
          <option value="IN_PROGRESS">{t("قيد المعالجة", "In Progress")}</option>
          <option value="WAITING_CUSTOMER">{t("بانتظار العميل", "Waiting Customer")}</option>
          <option value="RESOLVED">{t("تم الحل", "Resolved")}</option>
          <option value="CLOSED">{t("مغلقة", "Closed")}</option>
        </select>

        <div className="flex gap-2">
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input flex-1">
            <option value="">{t("الأولوية", "Priority")}</option>
            <option value="URGENT">URGENT</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input flex-1">
            <option value="">{t("التصنيف", "Category")}</option>
            <option value="TECHNICAL">TECHNICAL</option>
            <option value="BILLING">BILLING</option>
            <option value="FEATURE_REQUEST">FEATURE</option>
            <option value="ACCESS_ROLES">ACCESS</option>
            <option value="OTHER">OTHER</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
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
                  <th className="px-5 py-3.5 text-start">{t("رقم التذكرة", "Ticket #")}</th>
                  <th className="px-5 py-3.5 text-start">{t("الموضوع والعميل", "Subject & Company")}</th>
                  <th className="px-5 py-3.5 text-start">{t("التصنيف", "Category")}</th>
                  <th className="px-5 py-3.5 text-start">{t("الأولوية", "Priority")}</th>
                  <th className="px-5 py-3.5 text-start">{t("الحالة", "Status")}</th>
                  <th className="px-5 py-3.5 text-start">{t("آخر تحديث", "Updated")}</th>
                  <th className="px-5 py-3.5 text-end">{t("متابعة", "Open")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((tk) => (
                  <tr key={tk.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-900">{tk.ticket_number}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">{tk.subject}</div>
                      <div className="text-xs text-slate-500">
                        {tk.tenant_display_name} • {tk.requester_name}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {tk.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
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
                        label={tk.priority}
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={tk.status} dot />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {new Date(tk.updated_at).toLocaleString(ar ? "ar-SA" : "en-US")}
                    </td>
                    <td className="px-5 py-3.5 text-end">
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
