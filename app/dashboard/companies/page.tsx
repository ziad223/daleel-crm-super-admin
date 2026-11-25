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
  FolderOpen,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useData } from "@/lib/context/DataContext";
import { providerGet } from "@/lib/provider-api";
import CompanyRowActions from "@/components/companies/CompanyRowActions";

type Company = {
  id: string;
  display_name: string;
  slug: string;
  status: string;
  hostname: string | null;
  plan_code: string | null;
  subscription_status: string | null;
};

function companyBadge(status: string, ar: boolean): { className: string; label: string } {
  if (status === "ACTIVE") return { className: "badge badge-success", label: ar ? "نشطة" : "Active" };
  if (status === "SUSPENDED") return { className: "badge badge-warning", label: ar ? "معلّقة" : "Suspended" };
  if (status === "ARCHIVED") return { className: "badge badge-neutral", label: ar ? "مؤرشفة" : "Archived" };
  return { className: "badge badge-info", label: status };
}

function subBadge(status: string | null, ar: boolean): { className: string; label: string } {
  if (!status) return { className: "badge badge-neutral", label: ar ? "بلا اشتراك" : "None" };
  if (status === "ACTIVE") return { className: "badge badge-success", label: ar ? "نشط" : "Active" };
  if (status === "TRIAL" || status === "TRIALING")
    return { className: "badge badge-info", label: ar ? "تجريبي" : "Trial" };
  return { className: "badge badge-danger", label: status };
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
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return `${company.display_name} ${company.slug} ${company.hostname ?? ""} ${company.plan_code ?? ""}`
      .toLowerCase()
      .includes(term);
  });

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {ar ? "إدارة الشركات (Tenants)" : "Companies Directory"}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {ar
                ? "استعراض جميع الشركات المؤسسة على المنصة، نطاقاتها الفرعية، وحالات اشتراكها."
                : "View and manage all provisioned tenant workspaces, subdomains, and subscription tiers."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={load}
            className="btn-outline"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>{ar ? "تحديث" : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="btn-accent"
            onClick={() => setShowAddCompanyModal(true)}
          >
            <Plus className="w-4 h-4" />
            <span>{ar ? "إنشاء شركة" : "Create Company"}</span>
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {/* Search & Filter */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <Search
            className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
              ar ? "right-3.5" : "left-3.5"
            }`}
          />
          <input
            className="input"
            style={{ paddingInlineStart: "2.5rem" }}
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
          aria-label={ar ? "تصفية حسب الحالة" : "Filter by status"}
          className="input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">{ar ? "جميع حالات الشركات" : "All Statuses"}</option>
          <option value="ACTIVE">{ar ? "نشطة (ACTIVE)" : "Active"}</option>
          <option value="SUSPENDED">{ar ? "معلّقة (SUSPENDED)" : "Suspended"}</option>
          <option value="ARCHIVED">{ar ? "مؤرشفة (ARCHIVED)" : "Archived"}</option>
        </select>
      </div>

      {/* Table */}
      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {ar ? "جارٍ تحميل سجل الشركات…" : "Loading companies…"}
          </div>
        ) : visible.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-700">
              {ar ? "لا توجد شركات مطابقة" : "No matching companies found"}
            </p>
            <p className="text-xs text-slate-500">
              {ar
                ? "جرّب تعديل البحث أو أنشئ شركة جديدة من الزر أعلاه."
                : "Adjust your search criteria or provision a new company."}
            </p>
          </div>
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
                const cBadge = companyBadge(company.status, ar);
                const sBadge = subBadge(company.subscription_status, ar);
                return (
                  <tr key={company.id}>
                    <td>
                      <Link
                        href={`/dashboard/companies/${company.id}`}
                        className="flex items-center gap-3 group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-blue-50 text-[var(--primary)] flex items-center justify-center font-bold text-sm shrink-0">
                          {company.display_name.trim().charAt(0).toUpperCase() || "C"}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-[var(--primary)] transition-colors">
                            {company.display_name}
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
                      <span className={cBadge.className}>{cBadge.label}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 text-xs">
                          {company.plan_code ?? (ar ? "غير محددة" : "Unassigned")}
                        </span>
                        <span className={sBadge.className}>{sBadge.label}</span>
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
    </section>
  );
}
