"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Building2,
  PauseCircle,
  Layers,
  Plus,
  RefreshCw,
  ArrowUpRight,
  ShieldAlert,
  CreditCard,
  FileSearch,
  LayoutDashboard,
  FlaskConical,
  Coins,
  CalendarClock,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useData } from "@/lib/context/DataContext";
import { providerGet } from "@/lib/provider-api";
import { formatDate, formatMoney, type ProviderCurrencySettings } from "@/lib/format";
import DemoSandboxModal from "@/components/modals/DemoSandboxModal";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard, type StatCardTone } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

type ExpiringItem = {
  id: string;
  display_name: string;
  slug: string;
  plan_code: string | null;
  subscription_status: string;
  current_period_ends_at: string;
  days_remaining: number;
};

type Summary = {
  companies_by_status: Record<string, number> | null;
  demo_sandboxes?: { total: number; active: number; suspended: number } | null;
  paid_mrr_by_currency?: Record<string, number>;
  default_currency_code?: string;
  expiring_soon?: {
    within_7_days: number;
    within_14_days: number;
    within_30_days: number;
    items: ExpiringItem[];
  };
  plans: number | null;
  pending_approvals: number | null;
};

export default function SuperAdminDashboard() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const { setShowAddCompanyModal } = useData();
  const [data, setData] = useState<Summary | null>(null);
  const [defaultCurrency, setDefaultCurrency] = useState("SAR");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showDemoModal, setShowDemoModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [body, currBody] = await Promise.all([
        providerGet<{ data: Summary }>("/api/v1/super/dashboard"),
        providerGet<{ data: ProviderCurrencySettings }>("/api/v1/super/settings/currency").catch(() => null),
      ]);
      setData(body.data);
      const resolvedDefault =
        currBody?.data?.default_currency_code || body.data.default_currency_code || "SAR";
      setDefaultCurrency(resolvedDefault);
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
  const mrrEntries = data?.paid_mrr_by_currency ? Object.entries(data.paid_mrr_by_currency) : [];
  const mrrValue: ReactNode =
    mrrEntries.length === 0 ? (
      <span className="ltr-nums">{formatMoney(0, defaultCurrency, locale)}</span>
    ) : mrrEntries.length === 1 ? (
      <span className="ltr-nums">{formatMoney(mrrEntries[0][1], mrrEntries[0][0], locale)}</span>
    ) : (
      <div className="flex flex-col gap-1.5 pt-0.5">
        {mrrEntries.map(([curr, amt]) => (
          <span
            key={curr}
            className="ltr-nums inline-flex w-fit max-w-full items-center rounded-lg border border-blue-100/90 bg-blue-50/70 px-2 py-0.5 text-sm font-extrabold text-slate-900 leading-snug"
          >
            {formatMoney(amt, curr, locale)}
          </span>
        ))}
      </div>
    );

  const cards: Array<{
    key: string;
    label: ReactNode;
    value: ReactNode;
    sub: string;
    icon: typeof Building2;
    tone: StatCardTone;
    href: string;
  }> = data
    ? [
        {
          key: "active-companies",
          label: ar ? "الشركات الفعلية النشطة" : "Live Active Companies",
          value: companies ? String(companies.ACTIVE ?? 0) : "—",
          sub: ar ? "دون بيئات الديمو" : "Excludes demo sandboxes",
          icon: Building2,
          tone: "emerald",
          href: "/dashboard/companies",
        },
        {
          key: "paid-mrr",
          label: ar ? (
            <>
              الإيراد الشهري المتكرر{" "}
              <bdi dir="ltr" className="font-semibold text-slate-400">
                MRR
              </bdi>
            </>
          ) : (
            "Paid Recurring MRR"
          ),
          value: mrrValue,
          sub: ar ? "الاشتراكات المدفوعة فقط" : "Active non-demo subscriptions",
          icon: Coins,
          tone: "primary",
          href: "/dashboard/subscriptions",
        },
        {
          key: "demo-sandboxes",
          label: ar ? "بيئات الديمو النشطة" : "Demo Sandboxes",
          value: data.demo_sandboxes ? String(data.demo_sandboxes.active) : "0",
          sub: ar
            ? `إجمالي المُنشأ: ${data.demo_sandboxes?.total ?? 0}`
            : `Total provisioned: ${data.demo_sandboxes?.total ?? 0}`,
          icon: FlaskConical,
          tone: "violet",
          href: "/dashboard/companies",
        },
        {
          key: "expiring-14d",
          label: ar ? "تنتهي خلال 14 يومًا" : "Expiring ≤ 14 Days",
          value: String(data.expiring_soon?.within_14_days ?? 0),
          sub: ar
            ? `7 أيام: ${data.expiring_soon?.within_7_days ?? 0} · 30 يومًا: ${data.expiring_soon?.within_30_days ?? 0}`
            : `7d: ${data.expiring_soon?.within_7_days ?? 0} · 30d: ${data.expiring_soon?.within_30_days ?? 0}`,
          icon: CalendarClock,
          tone: "amber",
          href: "/dashboard/companies",
        },
        {
          key: "suspended-tenants",
          label: ar ? "الشركات المعلّقة" : "Suspended Tenants",
          value: companies ? String(companies.SUSPENDED ?? 0) : "—",
          sub: ar ? "موقوفة مؤقتًا" : "Temporarily paused",
          icon: PauseCircle,
          tone: "rose",
          href: "/dashboard/companies",
        },
      ]
    : [];

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<LayoutDashboard className="h-5 w-5" />}
        title={
          ar ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span>لوحة تحكم المنصة المركزية</span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-500">
                <bdi dir="ltr">SaaS Control Plane</bdi>
              </span>
            </span>
          ) : (
            "Platform SaaS Control Plane"
          )
        }
        badge={<StatusBadge variant="success" label={ar ? "المزوّد الرئيسي" : "Super Admin"} dot />}
        subtitle={
          ar
            ? "متابعة الإيرادات المتكررة الفعلية، التجديدات القريبة، الباقات المرنة، وبيئات الديمو التفاعلية."
            : "Monitor live recurring revenue, upcoming renewals, dynamic plans, and interactive demo sandboxes."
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
              <span>{ar ? "تحديث" : "Refresh"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDemoModal(true)}
              className="btn-outline border-violet-200 text-violet-700 hover:bg-violet-50"
            >
              <FlaskConical className="w-4 h-4" />
              <span>{ar ? "إطلاق ديمو / تجربة" : "Launch Demo / Trial"}</span>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 items-stretch gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="stat-card animate-pulse space-y-3 h-32" />
          ))}
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 items-stretch gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.key}
                href={card.href}
                className="group block h-full rounded-2xl focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              >
                <StatCard
                  label={card.label}
                  value={card.value}
                  tone={card.tone}
                  icon={<Icon className="h-5 w-5" />}
                  className="group-hover:border-[var(--primary-border)] group-hover:shadow-sm"
                  subtitle={
                    <span className="mt-1 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <span className="line-clamp-2 leading-relaxed">{card.sub}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-all group-hover:text-[var(--primary)] ${
                          ar
                            ? "-scale-x-100 group-hover:-translate-x-0.5"
                            : "group-hover:translate-x-0.5"
                        }`}
                      />
                    </span>
                  }
                />
              </Link>
            );
          })}
        </div>
      )}

      {/* Expiring Soon Renewal Radar */}
      {data?.expiring_soon && data.expiring_soon.items.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4 text-start">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {ar ? "رادار التجديدات والاشتراكات القريبة من الانتهاء (خلال 30 يومًا)" : "Upcoming Renewals Radar (Next 30 Days)"}
              </h2>
              <p className="text-xs text-slate-500">
                {ar
                  ? "شركات فعلية يقترب موعد تجديد اشتراكها مرتبة حسب الأقرب انتهاءً."
                  : "Live tenant subscriptions approaching period end, sorted by urgency."}
              </p>
            </div>
          </div>

          <div className="table-wrap overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{ar ? "الشركة" : "Company"}</th>
                  <th>{ar ? "الباقة" : "Plan"}</th>
                  <th>{ar ? "الحالة" : "Status"}</th>
                  <th>{ar ? "تاريخ الانتهاء" : "Ends At"}</th>
                  <th>{ar ? "الأيام المتبقية" : "Days Left"}</th>
                </tr>
              </thead>
              <tbody>
                {data.expiring_soon.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link
                        href={`/dashboard/companies/${item.id}`}
                        className="font-bold text-[var(--primary)] hover:underline"
                      >
                        {item.display_name}
                      </Link>
                    </td>
                    <td className="font-mono text-xs uppercase">{item.plan_code ?? "—"}</td>
                    <td>
                      <StatusBadge status={item.subscription_status} />
                    </td>
                    <td className="text-xs text-slate-600 tabular-nums">
                      {formatDate(item.current_period_ends_at, locale)}
                    </td>
                    <td>
                      <StatusBadge
                        variant={item.days_remaining <= 7 ? "danger" : "warning"}
                        label={
                          ar
                            ? `${item.days_remaining} يوم`
                            : `${item.days_remaining}d remaining`
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 items-stretch gap-4">
        <Link
          href="/dashboard/plans"
          className="group stat-card h-full flex items-center justify-between gap-4 text-start hover:border-[var(--primary-border)] hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl border border-emerald-200/70 bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-sm group-hover:text-[var(--primary)] transition-colors">
                {ar ? "محرر الباقات والتسعير والمزايا" : "Dynamic Plans & Feature Matrix"}
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {ar ? "تحديث الأسعار والحدود مع حماية المشتركين الحاليين" : "Edit pricing, quotas & default feature flags"}
              </p>
            </div>
          </div>
          <ArrowUpRight
            aria-hidden="true"
            className={`w-4 h-4 text-slate-400 shrink-0 transition-all group-hover:text-[var(--primary)] ${
              ar ? "-scale-x-100 group-hover:-translate-x-0.5" : "group-hover:translate-x-0.5"
            }`}
          />
        </Link>

        <Link
          href="/dashboard/subscriptions"
          className="group stat-card h-full flex items-center justify-between gap-4 text-start hover:border-[var(--primary-border)] hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-sm group-hover:text-[var(--primary)] transition-colors">
                {ar ? "إدارة الاشتراكات والحدود" : "Subscriptions & Quotas"}
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {ar ? "تخصيص الباقات والتجديد واستثناءات السعة" : "Assign plans, renew periods & set overrides"}
              </p>
            </div>
          </div>
          <ArrowUpRight
            aria-hidden="true"
            className={`w-4 h-4 text-slate-400 shrink-0 transition-all group-hover:text-[var(--primary)] ${
              ar ? "-scale-x-100 group-hover:-translate-x-0.5" : "group-hover:translate-x-0.5"
            }`}
          />
        </Link>

        <Link
          href="/dashboard/audit-logs"
          className="group stat-card h-full flex items-center justify-between gap-4 text-start hover:border-[var(--primary-border)] hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl border border-violet-200/70 bg-violet-50 text-violet-700 flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
              <FileSearch className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-sm group-hover:text-[var(--primary)] transition-colors">
                {ar ? "سجل التدقيق الأمني" : "Security Audit Trail"}
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {ar ? "مراجعة كافة العمليات الإدارية والأمنية" : "Review immutable platform security events"}
              </p>
            </div>
          </div>
          <ArrowUpRight
            aria-hidden="true"
            className={`w-4 h-4 text-slate-400 shrink-0 transition-all group-hover:text-[var(--primary)] ${
              ar ? "-scale-x-100 group-hover:-translate-x-0.5" : "group-hover:translate-x-0.5"
            }`}
          />
        </Link>
      </div>

      <DemoSandboxModal
        isOpen={showDemoModal}
        onClose={() => setShowDemoModal(false)}
        onCreated={() => void load()}
      />
    </section>
  );
}
