"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Plus,
  Search,
  Globe,
  RefreshCw,
  AlertCircle,
  FlaskConical,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { CapabilityAction } from "@/components/auth/CapabilityGuard";
import { useData } from "@/lib/context/DataContext";
import { providerGet } from "@/lib/provider-api";
import CompanyRowActions from "@/components/companies/CompanyRowActions";
import DemoSandboxModal from "@/components/modals/DemoSandboxModal";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

type Company = {
  id: string;
  display_name: string;
  slug: string;
  status: string;
  hostname: string | null;
  plan_code: string | null;
  subscription_status: string | null;
  is_demo?: boolean;
  demo_template?: string | null;
  demo_expires_at?: string | null;
};

function demoExpiryBadge(
  company: Company,
  ar: boolean,
): { variant: "danger" | "warning" | "info"; label: string } | null {
  if (!company.is_demo) return null;
  if (company.status === "SUSPENDED") {
    return { variant: "danger", label: ar ? "موقوف / مغلق" : "Locked" };
  }
  if (!company.demo_expires_at) return null;
  const ms = new Date(company.demo_expires_at).getTime() - Date.now();
  if (Number.isNaN(ms)) return null;
  if (ms <= 0) {
    return { variant: "danger", label: ar ? "منتهي" : "Expired" };
  }
  const days = Math.ceil(ms / 86_400_000);
  if (days <= 2) {
    return {
      variant: "warning",
      label: ar
        ? days <= 1
          ? "ينتهي خلال 24 ساعة"
          : `متبقي ${days} يوم`
        : days <= 1
          ? "< 1d left"
          : `${days}d left`,
    };
  }
  return {
    variant: "info",
    label: ar ? `متبقي ${days} يوم` : `${days}d left`,
  };
}

function companyStatusLabel(status: string, ar: boolean): string {
  if (status === "ACTIVE") return ar ? "نشطة" : "Active";
  if (status === "SUSPENDED") return ar ? "معلّقة" : "Suspended";
  if (status === "ARCHIVED") return ar ? "مؤرشفة" : "Archived";
  return status;
}

function subStatusLabel(status: string | null, ar: boolean): string {
  if (!status) return ar ? "بلا اشتراك" : "None";
  if (status === "ACTIVE") return ar ? "نشط" : "Active";
  if (status === "TRIAL" || status === "TRIALING") return ar ? "تجريبي" : "Trial";
  if (status === "GRACE") return ar ? "فترة سماح" : "Grace";
  if (status === "EXPIRED") return ar ? "منتهي" : "Expired";
  if (status === "CANCELLED") return ar ? "ملغى" : "Cancelled";
  return status;
}

export default function CompaniesPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const { setShowAddCompanyModal } = useData();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modeFilter, setModeFilter] = useState<"" | "live" | "demo">("");
  const [showDemoModal, setShowDemoModal] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    providerGet<{ data: Company[] }>("/api/v1/super/companies")
      .then((body) => setCompanies(body.data))
      .catch(() => setError(ar ? "تعذر تحميل قائمة الشركات." : "Unable to load companies."))
      .finally(() => setLoading(false));
  }, [ar]);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener("daleel-companies-refresh", refresh);
    return () => window.removeEventListener("daleel-companies-refresh", refresh);
  }, [load]);

  const visible = companies.filter((company) => {
    if (statusFilter && company.status !== statusFilter) return false;
    if (modeFilter === "demo" && !company.is_demo) return false;
    if (modeFilter === "live" && company.is_demo) return false;
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return `${company.display_name} ${company.slug} ${company.hostname ?? ""} ${company.plan_code ?? ""}`
      .toLowerCase()
      .includes(term);
  });

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<Building2 className="h-5 w-5" />}
        title={ar ? "إدارة الشركات والبيئات التجريبية" : "Companies & Sandbox Directory"}
        subtitle={
          ar
            ? "استعراض جميع الشركات المؤسسة، الاشتراكات المخصصة، وبيئات الديمو التفاعلية."
            : "Manage live tenant workspaces, custom entitlements, and interactive demo sandboxes."
        }
        actions={
          <>
            <button
              type="button"
              disabled={loading}
              onClick={load}
              className="btn-outline"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>{ar ? "تحديث" : "Refresh"}</span>
            </button>
            <CapabilityAction requiredCapabilities={["company.provision"]}><button
              type="button"
              onClick={() => setShowDemoModal(true)}
              className="btn-outline border-violet-200 text-violet-700 hover:bg-violet-50"
            >
              <FlaskConical className="w-4 h-4" />
              <span>{ar ? "إنشاء ديمو / تجربة" : "Create Demo / Trial"}</span>
            </button></CapabilityAction>
            <CapabilityAction requiredCapabilities={["company.provision"]}><button
              type="button"
              className="btn-primary"
              onClick={() => setShowAddCompanyModal(true)}
            >
              <Plus className="w-4 h-4" />
              <span>{ar ? "إنشاء شركة" : "Create Company"}</span>
            </button></CapabilityAction>
          </>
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

      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="pointer-events-none w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            className="input ps-10"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              ar
                ? "بحث باسم الشركة، النطاق الفرعي، أو الخطة…"
                : "Search by company name, subdomain, or plan…"
            }
          />
        </div>
        <select
          aria-label={ar ? "النوع" : "Workspace type"}
          className="input md:col-span-3"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value as "" | "live" | "demo")}
        >
          <option value="">{ar ? "الكل (شركات + ديمو)" : "All Workspaces"}</option>
          <option value="live">{ar ? "شركات فعلية فقط" : "Live Companies Only"}</option>
          <option value="demo">{ar ? "بيئات ديمو تفاعلية" : "Demo Sandboxes Only"}</option>
        </select>
        <select
          aria-label={ar ? "تصفية حسب الحالة" : "Filter by status"}
          className="input md:col-span-3"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">{ar ? "جميع الحالات" : "All Statuses"}</option>
          <option value="ACTIVE">{ar ? "نشطة (ACTIVE)" : "Active"}</option>
          <option value="SUSPENDED">{ar ? "معلّقة (SUSPENDED)" : "Suspended"}</option>
          <option value="ARCHIVED">{ar ? "مؤرشفة (ARCHIVED)" : "Archived"}</option>
        </select>
      </div>

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            isSearch={Boolean(query.trim() || statusFilter || modeFilter)}
            searchQuery={query || statusFilter}
          />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "الشركة" : "Company"}</th>
                <th>{ar ? "النطاق (Host)" : "Workspace Host"}</th>
                <th>{ar ? "حالة الشركة" : "Status"}</th>
                <th>{ar ? "الباقة والاشتراك" : "Plan & Subscription"}</th>
                <th>{ar ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((company) => {
                const demoBadge = demoExpiryBadge(company, ar);
                return (
                <tr key={company.id}>
                  <td>
                    <Link
                      href={`/dashboard/companies/${company.id}`}
                      className="flex items-center gap-3 group"
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                          company.is_demo
                            ? "bg-violet-100 text-violet-700"
                            : "bg-blue-50 text-[var(--primary)]"
                        }`}
                      >
                        {company.display_name.trim().charAt(0).toUpperCase() || "C"}
                      </div>
                      <div className="text-start">
                        <div className="font-bold text-slate-900 group-hover:text-[var(--primary)] transition-colors flex flex-wrap items-center gap-1.5">
                          <span>{company.display_name}</span>
                          {company.is_demo && (
                            <StatusBadge
                              variant="info"
                              label={ar ? "ديمو" : "Demo"}
                            />
                          )}
                          {demoBadge && (
                            <StatusBadge
                              variant={demoBadge.variant}
                              label={demoBadge.label}
                            />
                          )}
                        </div>
                        <div className="text-xs text-slate-400 font-mono" dir="ltr">
                          {company.slug}
                        </div>
                      </div>
                    </Link>
                  </td>
                  <td dir="ltr" className="font-mono text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-slate-400" />
                      {company.hostname ?? company.slug}
                    </span>
                  </td>
                  <td>
                    <StatusBadge
                      status={company.status}
                      label={companyStatusLabel(company.status, ar)}
                      dot
                    />
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 text-xs">
                        {company.plan_code ?? (ar ? "غير محددة" : "Unassigned")}
                      </span>
                      <StatusBadge
                        status={company.subscription_status}
                        label={subStatusLabel(company.subscription_status, ar)}
                      />
                    </div>
                  </td>
                  <td>
                    <CompanyRowActions company={company} isAr={ar} onChanged={load} />
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <DemoSandboxModal
        isOpen={showDemoModal}
        onClose={() => setShowDemoModal(false)}
        onCreated={load}
      />
    </section>
  );
}
