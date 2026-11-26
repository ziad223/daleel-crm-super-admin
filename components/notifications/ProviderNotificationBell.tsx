"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  LifeBuoy,
  CreditCard,
  Receipt,
  Building2,
  Megaphone,
  Info,
  CheckCheck,
  ExternalLink,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend } from "@/lib/provider-api";
import { cn } from "@/lib/utils";

export type ProviderNotificationCategory =
  | "SUPPORT"
  | "BILLING"
  | "SUBSCRIPTIONS"
  | "COMPANIES"
  | "MARKETING"
  | "SYSTEM";

export type ProviderNotificationItem = {
  id: string;
  category: ProviderNotificationCategory;
  event_key: string;
  severity: "INFO" | "SUCCESS" | "WARNING" | "CRITICAL";
  title_ar: string;
  title_en: string;
  body_ar: string;
  body_en: string;
  action_url: string | null;
  tenant_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
};

export const PROVIDER_NOTIFICATIONS_SYNC_EVENT = "daleel:provider-notifications-updated";

export function notifyProviderNotificationsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PROVIDER_NOTIFICATIONS_SYNC_EVENT));
  }
}

export function providerCategoryMeta(category: string) {
  switch (category) {
    case "SUPPORT":
      return { icon: LifeBuoy, bg: "bg-sky-50 text-sky-600 border-sky-100" };
    case "BILLING":
      return { icon: Receipt, bg: "bg-indigo-50 text-indigo-600 border-indigo-100" };
    case "SUBSCRIPTIONS":
      return { icon: CreditCard, bg: "bg-amber-50 text-amber-700 border-amber-100" };
    case "COMPANIES":
      return { icon: Building2, bg: "bg-emerald-50 text-emerald-600 border-emerald-100" };
    case "MARKETING":
      return { icon: Megaphone, bg: "bg-violet-50 text-violet-600 border-violet-100" };
    default:
      return { icon: Info, bg: "bg-slate-100 text-slate-600 border-slate-200" };
  }
}

export function providerSeverityDot(severity: string): string {
  switch (severity) {
    case "CRITICAL":
      return "bg-rose-500";
    case "WARNING":
      return "bg-amber-500";
    case "SUCCESS":
      return "bg-emerald-500";
    default:
      return "bg-blue-500";
  }
}

export function formatProviderRelativeTime(iso: string, ar: boolean): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.round((ts - Date.now()) / 1000);
  const absSec = Math.abs(diffSec);

  try {
    const rtf = new Intl.RelativeTimeFormat(ar ? "ar" : "en", { numeric: "auto" });
    if (absSec < 60) return ar ? "الآن" : "Just now";
    if (absSec < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
    if (absSec < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
    if (absSec < 86400 * 7) return rtf.format(Math.round(diffSec / 86400), "day");
  } catch {
    // Fallback
  }

  return new Date(iso).toLocaleDateString(ar ? "ar-SA" : "en-US", {
    month: "short",
    day: "numeric",
  });
}

export function ProviderNotificationBell() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<ProviderNotificationItem[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [busy, setBusy] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const pollUnreadCount = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    try {
      const res = await providerGet<{ data: { unread_count: number } }>(
        "/api/v1/provider/notifications/unread-count",
      );
      setUnreadCount(Number(res.data?.unread_count ?? 0));
    } catch {
      // Silent background badge poll
    }
  }, []);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const res = await providerGet<{
        data: ProviderNotificationItem[];
        meta?: { summary?: { unread?: number } };
      }>("/api/v1/provider/notifications?per_page=8");
      setItems(Array.isArray(res.data) ? res.data : []);
      if (typeof res.meta?.summary?.unread === "number") {
        setUnreadCount(res.meta.summary.unread);
      }
    } catch {
      // Ignore transient errors
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    void pollUnreadCount();
    const interval = window.setInterval(() => {
      void pollUnreadCount();
    }, 60_000);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void pollUnreadCount();
      }
    };
    const onManualSync = () => {
      void pollUnreadCount();
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener(PROVIDER_NOTIFICATIONS_SYNC_EVENT, onManualSync);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener(PROVIDER_NOTIFICATIONS_SYNC_EVENT, onManualSync);
    };
  }, [pollUnreadCount]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function toggleDropdown() {
    const next = !open;
    setOpen(next);
    if (next) {
      void loadFeed();
    }
  }

  async function handleSelect(item: ProviderNotificationItem) {
    if (!item.read_at) {
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      void providerSend(
        `/api/v1/provider/notifications/${encodeURIComponent(item.id)}/read`,
        "POST",
      ).catch(() => undefined);
    }
    setOpen(false);
    if (item.action_url && item.action_url.startsWith("/") && !item.action_url.startsWith("//")) {
      router.push(item.action_url);
    }
  }

  async function handleMarkAllRead() {
    if (busy || unreadCount === 0) return;
    setBusy(true);
    try {
      await providerSend("/api/v1/provider/notifications/read-all", "POST");
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((row) => ({ ...row, read_at: row.read_at ?? nowIso })));
      setUnreadCount(0);
      notifyProviderNotificationsChanged();
    } catch {
      // Ignore
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={toggleDropdown}
        className={cn(
          "relative p-2 rounded-xl hover:bg-slate-100 transition-colors border border-transparent hover:border-slate-100 cursor-pointer",
          open && "bg-slate-100 border-slate-100",
        )}
        title={ar ? "الإشعارات" : "Notifications"}
      >
        <Bell className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-slate-600" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={cn(
            "absolute top-12 z-55 w-[340px] sm:w-[390px] bg-white rounded-2xl border border-slate-200/90 shadow-xl overflow-hidden text-start",
            ar ? "left-0 origin-top-left" : "right-0 origin-top-right",
          )}
        >
          <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-slate-900">
                {ar ? "تنبيهات المنصة" : "Platform Notifications"}
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMarkAllRead()}
                className="text-[11px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{ar ? "تحديد الكل كمقروء" : "Mark all read"}</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
            {loadingFeed && items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                {ar ? "جارٍ تحميل التنبيهات…" : "Loading notifications…"}
              </p>
            ) : items.length === 0 ? (
              <div className="px-5 py-8 text-center space-y-1">
                <Bell className="w-6 h-6 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">
                  {ar ? "لا توجد تنبيهات جديدة" : "No new platform alerts"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {ar
                    ? "ستظهر هنا تذاكر الدعم والاشتراكات القريبة من الانتهاء والفواتير."
                    : "Support tickets, expiring subscriptions, and billing alerts appear here."}
                </p>
              </div>
            ) : (
              items.map((notif) => {
                const { icon: Icon, bg } = providerCategoryMeta(notif.category);
                const isUnread = !notif.read_at;
                return (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => void handleSelect(notif)}
                    className={cn(
                      "w-full p-3.5 flex items-start gap-3 transition-colors hover:bg-slate-50 cursor-pointer text-start",
                      isUnread ? "bg-blue-50/30" : "bg-white",
                    )}
                  >
                    <div
                      className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 mt-0.5",
                        bg,
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-xs leading-snug line-clamp-2",
                            isUnread ? "font-bold text-slate-900" : "font-medium text-slate-700",
                          )}
                        >
                          {ar ? notif.title_ar : notif.title_en}
                        </p>
                        {isUnread && (
                          <span
                            className={cn(
                              "w-2 h-2 rounded-full shrink-0 mt-1",
                              providerSeverityDot(notif.severity),
                            )}
                          />
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {ar ? notif.body_ar : notif.body_en}
                      </p>

                      <span className="block text-[10px] text-slate-400">
                        {formatProviderRelativeTime(notif.created_at, ar)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <Link
            href="/dashboard/notifications"
            onClick={() => setOpen(false)}
            className="px-4 py-2.5 text-center text-xs font-bold text-slate-600 hover:text-[var(--primary)] border-t border-slate-100 bg-slate-50/70 flex justify-center items-center gap-1.5 transition-colors"
          >
            <span>{ar ? "عرض كل تنبيهات المنصة" : "View all notifications"}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
