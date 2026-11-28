"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  PauseCircle,
  Layers,
  Clock,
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
import { formatMoney, type ProviderCurrencySettings } from "@/lib/format";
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
  const mrrLabel =
    mrrEntries.length > 0
      ? mrrEntries.map(([curr, amt]) => formatMoney(amt, curr, locale)).join(" · ")
      : formatMoney(0, defaultCurrency, locale);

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
          label: ar ? "الشركات الفعلية النشطة" : "Live Active Companies",
          value: companies ? String(companies.ACTIVE ?? 0) : "—",
          sub: ar ? "مستبعد منها بيئات الديمو" : "Excludes demo sandboxes",
          icon: Building2,
          tone: "emerald",
          href: "/dashboard/companies",
        },
        {
          label: ar ? "الإيراد الشهري المتكرر (MRR)" : "Paid Recurring MRR",
          value: mrrLabel,
          sub: ar ? "الاشتراكات الفعلية المدفوعة فقط" : "Active non-demo subscriptions",
          icon: Coins,
          tone: "primary",
          href: "/dashboard/subscriptions",
        },
        {
          label: ar ? "بيئات الديمو التفاعلية" : "Demo Sandboxes",
          value: data.demo_sandboxes ? String(data.demo_sandboxes.active) : "0",
          sub: ar
            ? `إجمالي الديمو: ${data.demo_sandboxes?.total ?? 0}`
            : `Total provisioned: ${data.demo_sandboxes?.total ?? 0}`,
          icon: FlaskConical,
          tone: "violet",
          href: "/dashboard/companies",
        },
        {
          label: ar ? "اشتراكات تنتهي خلال 14 يومًا" : "Expiring ≤ 14 Days",
          value: String(data.expiring_soon?.within_14_days ?? 0),
          sub: ar
            ? `خلال 7 أيام: ${data.expiring_soon?.within_7_days ?? 0} · خلال 30 يومًا: ${data.expiring_soon?.within_30_days ?? 0}`
            : `7d: ${data.expiring_soon?.within_7_days ?? 0} · 30d: ${data.expiring_soon?.within_30_days ?? 0}`,
          icon: CalendarClock,
          tone: "amber",
          href: "/dashboard/companies",
        },
        {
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
        title={ar ? "لوحة تحكم المنصة المركزية (SaaS Control Plane)" : "Platform SaaS Control Plane"}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="stat-card animate-pulse space-y-3 h-28" />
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
                    <td className="text-xs text-slate-600">
                      {new Date(item.current_period_ends_at).toLocaleDateString(
                        ar ? "ar-SA" : "en-US",
                      )}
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/dashboard/plans"
          className="stat-card flex items-center justify-between gap-4 text-start"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                {ar ? "محرر الباقات والتسعير والمزايا" : "Dynamic Plans & Feature Matrix"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ar ? "تحديث الأسعار والحدود مع حماية المشتركين الحاليين" : "Edit pricing, quotas & default feature flags"}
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

      <DemoSandboxModal
        isOpen={showDemoModal}
        onClose={() => setShowDemoModal(false)}
        onCreated={() => void load()}
      />
    </section>
  );
}
