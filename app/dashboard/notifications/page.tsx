"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  formatProviderRelativeTime,
  notifyProviderNotificationsChanged,
  providerCategoryMeta,
  type ProviderNotificationCategory,
  type ProviderNotificationItem,
} from "@/components/notifications/ProviderNotificationBell";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";

type NotificationsMeta = {
  page: number;
  per_page: number;
  total: number;
  summary?: {
    unread: number;
    today: number;
    total: number;
  };
};

const CATEGORIES: Array<{
  key: "" | ProviderNotificationCategory;
  ar: string;
  en: string;
}> = [
  { key: "", ar: "الكل", en: "All" },
  { key: "SUPPORT", ar: "الدعم الفني", en: "Support Tickets" },
  { key: "SUBSCRIPTIONS", ar: "الاشتراكات", en: "Subscriptions" },
  { key: "BILLING", ar: "الفوترة والتحصيل", en: "Billing" },
  { key: "COMPANIES", ar: "الشركات", en: "Companies" },
  { key: "MARKETING", ar: "التعميمات", en: "Broadcasts" },
  { key: "SYSTEM", ar: "النظام", en: "System" },
];

function severityBadgeVariant(severity: string): "info" | "success" | "warning" | "danger" {
  if (severity === "CRITICAL") return "danger";
  if (severity === "WARNING") return "warning";
  if (severity === "SUCCESS") return "success";
  return "info";
}

export default function ProviderNotificationsPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const router = useRouter();
  const t = useCallback((arabic: string, english: string) => (ar ? arabic : english), [ar]);

  const [category, setCategory] = useState<"" | ProviderNotificationCategory>("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ProviderNotificationItem[]>([]);
  const [meta, setMeta] = useState<NotificationsMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    summary: { unread: 0, today: 0, total: 0 },
  });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        page: String(page),
        per_page: "20",
      });
      if (unreadOnly) qs.set("unread_only", "1");
      if (category) qs.set("category", category);

      const res = await providerGet<{
        data: ProviderNotificationItem[];
        meta: NotificationsMeta;
      }>(`/api/v1/provider/notifications?${qs.toString()}`);

      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(
        res.meta ?? {
          page,
          per_page: 20,
          total: 0,
          summary: { unread: 0, today: 0, total: 0 },
        },
      );
    } catch (caught) {
      const err = caught as Partial<ApiError>;
      setError(
        err?.message ||
          t("تعذر تحميل إشعارات المنصة.", "Unable to load platform notifications."),
      );
    } finally {
      setLoading(false);
    }
  }, [category, page, t, unreadOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(item: ProviderNotificationItem, navigateAfter = false) {
    if (!item.read_at) {
      try {
        await providerSend(
          `/api/v1/provider/notifications/${encodeURIComponent(item.id)}/read`,
          "POST",
        );
        notifyProviderNotificationsChanged();
        await load();
      } catch (caught) {
        const err = caught as Partial<ApiError>;
        setError(err?.message || t("تعذر تحديث حالة الإشعار.", "Unable to mark notification read."));
      }
    }
    if (
      navigateAfter &&
      item.action_url &&
      item.action_url.startsWith("/") &&
      !item.action_url.startsWith("//")
    ) {
      router.push(item.action_url);
    }
  }

  async function markAllRead() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await providerSend("/api/v1/provider/notifications/read-all", "POST");
      notifyProviderNotificationsChanged();
      await load();
    } catch (caught) {
      const err = caught as Partial<ApiError>;
      setError(err?.message || t("تعذر تحديد الكل كمقروء.", "Unable to mark all read."));
    } finally {
      setBusy(false);
    }
  }

  const summary = meta.summary ?? { unread: 0, today: 0, total: meta.total };
  const totalPages = Math.max(1, Math.ceil(meta.total / (meta.per_page || 20)));

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <PageHeader
          icon={<Bell className="h-5 w-5" />}
          title={t("مركز تنبيهات المنصة", "Platform Notifications")}
          subtitle={t(
            "متابعة تذاكر الدعم الفني للشركات، الاشتراكات المقتربة من الانتهاء، وفواتير المنصة الفورية.",
            "Monitor incoming support tickets, expiring company subscriptions, and B2B billing events.",
          )}
          actions={
            <>
              <button
                type="button"
                disabled={loading || busy}
                onClick={() => void load()}
                className="btn-outline"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                <span>{t("تحديث", "Refresh")}</span>
              </button>
              {summary.unread > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markAllRead()}
                  className="btn-primary"
                >
                  <CheckCheck className="h-4 w-4" />
                  <span>{t("تحديد الكل كمقروء", "Mark All Read")}</span>
                </button>
              )}
            </>
          }
        />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label={t("غير مقروءة", "Unread Alerts")}
          value={summary.unread}
          tone="rose"
          icon={<Bell className="h-5 w-5" />}
        />
        <StatCard
          label={t("تنبيهات اليوم", "Received Today")}
          value={summary.today}
          tone="amber"
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label={t("إجمالي التنبيهات", "Total Notifications")}
          value={summary.total}
          tone="primary"
          icon={<Sparkles className="h-5 w-5" />}
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key || "ALL"}
                type="button"
                onClick={() => {
                  setCategory(cat.key);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {ar ? cat.ar : cat.en}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => {
              setUnreadOnly(e.target.checked);
              setPage(1);
            }}
            className="rounded border-slate-300"
          />
          <span>{t("غير المقروءة فقط", "Unread only")}</span>
        </label>
      </div>

      {/* Feed */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t("جارٍ تحميل تنبيهات المنصة…", "Loading platform notifications…")}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            isSearch={Boolean(category || unreadOnly)}
            title={t("لا توجد تنبيهات مطابقة", "No notifications found")}
            description={t(
              "تظهر هنا تنبيهات تذاكر الدعم الجديدة والاشتراكات المقتربة من الانتهاء.",
              "Incoming support tickets, expiring subscriptions, and billing notices appear here.",
            )}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const { icon: Icon, bg } = providerCategoryMeta(item.category);
              const isUnread = !item.read_at;
              const catLabel =
                CATEGORIES.find((c) => c.key === item.category)?.[ar ? "ar" : "en"] ??
                item.category;

              return (
                <div
                  key={item.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-start transition-colors ${
                    isUnread ? "bg-blue-50/30" : "bg-white hover:bg-slate-50/60"
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${bg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          variant={severityBadgeVariant(item.severity)}
                          dot={isUnread}
                          label={catLabel}
                        />
                        <span className="text-xs text-slate-400">
                          {formatProviderRelativeTime(item.created_at, ar)}
                        </span>
                      </div>

                      <h3
                        className={`text-sm ${
                          isUnread ? "font-bold text-slate-900" : "font-semibold text-slate-800"
                        }`}
                      >
                        {ar ? item.title_ar : item.title_en}
                      </h3>

                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {ar ? item.body_ar : item.body_en}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 sm:pt-1">
                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => void markRead(item, false)}
                        className="btn-ghost btn-sm"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{t("كمقروء", "Mark read")}</span>
                      </button>
                    )}
                    {item.action_url && (
                      <button
                        type="button"
                        onClick={() => void markRead(item, true)}
                        className="btn-outline btn-sm"
                      >
                        <span>{t("فتح", "Open")}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span>
              {t(`صفحة ${meta.page} من ${totalPages}`, `Page ${meta.page} of ${totalPages}`)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-outline btn-sm"
              >
                {t("السابق", "Previous")}
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-outline btn-sm"
              >
                {t("التالي", "Next")}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
