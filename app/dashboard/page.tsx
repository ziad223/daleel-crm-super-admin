"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  PauseCircle,
  Archive,
  Layers,
  Clock,
  Plus,
  RefreshCw,
  ArrowUpRight,
  ShieldAlert,
  CreditCard,
  FileSearch,
  LayoutDashboard,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useData } from "@/lib/context/DataContext";
import { providerGet } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard, type StatCardTone } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

type Summary = {
  companies_by_status: Record<string, number> | null;
  plans: number | null;
  pending_approvals: number | null;
};

export default function SuperAdminDashboard() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const { setShowAddCompanyModal } = useData();
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await providerGet<{ data: Summary }>("/api/v1/super/dashboard");
      setData(body.data);
    } catch {
      setError(
        ar
          ? "تعذر تحميل مؤشرات لوحة التحكم الرئيسية للمنصة."
          : "Unable to load platform executive indicators.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
    const onRefresh = () => void load();
    window.addEventListener("daleel-companies-refresh", onRefresh);
    return () => window.removeEventListener("daleel-companies-refresh", onRefresh);
  }, [load]);

  const companies = data?.companies_by_status;
  const cards: Array<{
    label: string;
    value: string;
    sub: string;
    icon: typeof Building2;
    tone: StatCardTone;
    href: string;
  }> = data
    ? [
        {
          label: ar ? "الشركات النشطة" : "Active Companies",
          value: companies ? String(companies.ACTIVE ?? 0) : "—",
          sub: ar ? "نطاقات شركات عاملة حاليًا" : "Live tenant workspaces",
          icon: Building2,
          tone: "emerald",
          href: "/dashboard/companies",
        },
        {
          label: ar ? "الشركات المعلّقة" : "Suspended Tenants",
          value: companies ? String(companies.SUSPENDED ?? 0) : "—",
          sub: ar ? "موقوفة مؤقتًا" : "Temporarily paused",
          icon: PauseCircle,
          tone: "amber",
          href: "/dashboard/companies",
        },
        {
          label: ar ? "الشركات المؤرشفة" : "Archived Tenants",
          value: companies ? String(companies.ARCHIVED ?? 0) : "—",
          sub: ar ? "سجلات محتفظ بها للتدقيق" : "Retained in audit archive",
          icon: Archive,
          tone: "slate",
          href: "/dashboard/companies",
        },
        {
          label: ar ? "باقات المنصة" : "Active Plans",
          value: data.plans === null ? "—" : String(data.plans),
          sub: ar ? "خطط التسعير والحدود" : "Configured pricing tiers",
          icon: Layers,
          tone: "primary",
          href: "/dashboard/plans",
        },
        {
          label: ar ? "الموافقات المعلّقة" : "Pending Approvals",
          value: data.pending_approvals === null ? "—" : String(data.pending_approvals),
          sub: ar ? "عمليات حوكمة تنتظر المراجعة" : "Dual-control operations",
          icon: Clock,
          tone: "violet",
          href: "/dashboard/approvals",
        },
      ]
    : [];

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <PageHeader
          icon={<LayoutDashboard className="h-5 w-5" />}
          title={ar ? "لوحة تحكم المنصة المركزية" : "Platform Executive Overview"}
          badge={<StatusBadge variant="success" label={ar ? "المزوّد الرئيسي" : "Super Admin"} dot />}
          subtitle={
            ar
              ? "إدارة الشركات المشتركة، الباقات، الاشتراكات، وسجل التدقيق الأمني المركزي."
              : "Monitor multi-tenant companies, subscription plans, lifecycle governance, and security audit events."
          }
          actions={
            <>
              <button
                type="button"
                disabled={loading}
                onClick={() => void load()}
                className="btn-outline"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                <span>{ar ? "تحديث المؤشرات" : "Refresh"}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddCompanyModal(true)}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>{ar ? "إنشاء شركة جديدة" : "Provision Company"}</span>
              </button>
            </>
          }
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
          <button type="button" onClick={() => void load()} className="btn-outline btn-sm">
            {ar ? "إعادة المحاولة" : "Retry"}
          </button>
        </div>
      )}

      {loading && !data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="stat-card animate-pulse space-y-3">
              <div className="flex justify-between">
                <div className="h-4 w-24 rounded bg-slate-200" />
                <div className="h-10 w-10 rounded-xl bg-slate-100" />
              </div>
              <div className="h-8 w-16 rounded bg-slate-200" />
              <div className="h-3 w-28 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="group block rounded-2xl focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              >
                <StatCard
                  label={card.label}
                  value={card.value}
                  tone={card.tone}
                  icon={<Icon className="h-5 w-5" />}
                  subtitle={
                    <span className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <span className="truncate">{card.sub}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-[var(--primary)]" />
                    </span>
                  }
                />
              </Link>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/dashboard/companies"
          className="stat-card flex items-center justify-between gap-4 text-start"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                {ar ? "سجل الشركات والنطاقات" : "Tenant Directory"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ar ? "استعراض الشركات وتفاصيل النطاقات الفرعية" : "Inspect tenant domains, plans & status"}
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>

        <Link
          href="/dashboard/subscriptions"
          className="stat-card flex items-center justify-between gap-4 text-start"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[var(--primary)] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                {ar ? "إدارة الاشتراكات والحدود" : "Subscriptions & Quotas"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ar ? "تخصيص الباقات والتجديد واستثناءات السعة" : "Assign plans, renew periods & set overrides"}
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>

        <Link
          href="/dashboard/audit-logs"
          className="stat-card flex items-center justify-between gap-4 text-start"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <FileSearch className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                {ar ? "سجل التدقيق الأمني" : "Security Audit Trail"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ar ? "مراجعة كافة العمليات الإدارية والأمنية" : "Review immutable platform security events"}
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
