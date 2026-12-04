"use client";

import React, { Suspense, useState, useRef, useEffect, useMemo } from "react";
import {
  Search,
  Menu,
  CornerDownLeft,
  LayoutDashboard,
  Building2,
  Receipt,
  LifeBuoy,
  Globe,
  Shield,
  BarChart3,
  X,
  UserRound,
  ChevronDown,
  KeyRound,
  LogOut,
  Crown,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ProviderNotificationBell } from "@/components/notifications/ProviderNotificationBell";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";
import { useProviderAuthz } from "@/components/auth/ProviderAuthorizationProvider";
import { navigationAllowed } from "@/lib/providerNavigation";
import { providerSend } from "@/lib/provider-api";

type QuickJumpItem = {
  path: string;
  labelAr: string;
  labelEn: string;
  keywords: string;
  category: "tenants" | "billing" | "support" | "marketing" | "governance";
};

function QuickJumpSearch() {
  const { loading, hasAny } = useProviderAuthz();
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [indexedQuery, setIndexedQuery] = useState(query);
  if (query !== indexedQuery) {
    setIndexedQuery(query);
    setSelectedIndex(0);
  }

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setShowResults(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const allRoutes: QuickJumpItem[] = useMemo(
    () => [
      { path: "/dashboard", labelAr: "لوحة القيادة الرئيسية", labelEn: "Platform Overview", keywords: "dashboard home overview الرئيسية", category: "tenants" },
      { path: "/dashboard/companies", labelAr: "الشركات والمساحات", labelEn: "Companies Directory", keywords: "companies tenants شركات ديمو", category: "tenants" },
      { path: "/dashboard/plans", labelAr: "الباقات والخطط", labelEn: "Subscription Plans", keywords: "plans pricing باقات خطط", category: "billing" },
      { path: "/dashboard/subscriptions", labelAr: "الاشتراكات والحدود", labelEn: "Subscriptions & Overrides", keywords: "subscriptions quotas اشتراكات حدود", category: "billing" },
      { path: "/dashboard/billing/quotations", labelAr: "عروض أسعار الشركات (B2B)", labelEn: "B2B Quotations", keywords: "quotations quotes billing عروض اسعار", category: "billing" },
      { path: "/dashboard/billing/invoices", labelAr: "فواتير الاشتراكات", labelEn: "Subscription Invoices", keywords: "invoices billing payments فواتير مدفوعات", category: "billing" },
      { path: "/dashboard/tickets", labelAr: "مركز الدعم الفني", labelEn: "Support Center", keywords: "tickets support helpdesk تذاكر دعم", category: "support" },
      { path: "/dashboard/broadcasts", labelAr: "التعميمات والإعلانات", labelEn: "System Broadcasts", keywords: "broadcasts announcements تعميمات اعلانات", category: "support" },
      { path: "/dashboard/notifications", labelAr: "مركز الإشعارات", labelEn: "Notifications Center", keywords: "notifications alerts اشعارات تنبيهات", category: "support" },
      { path: "/dashboard/reports", labelAr: "التقارير والتحليلات التنفيذية", labelEn: "Executive Reports & Analytics", keywords: "reports mrr arr analytics تقارير تحليلات", category: "tenants" },
      { path: "/dashboard/marketing", labelAr: "استوديو الموقع التسويقي (CMS)", labelEn: "Marketing CMS Studio", keywords: "marketing cms website brand تسويق موقع علامة", category: "marketing" },
      { path: "/dashboard/marketing/inquiries", labelAr: "صندوق طلبات التواصل والتجربة", labelEn: "Contact & Demo Inquiries", keywords: "inquiries leads demo contact طلبات تواصل تجربة", category: "marketing" },
      { path: "/dashboard/users", labelAr: "مشرفو المنصة", labelEn: "Platform Administrators", keywords: "users admins team مشرفين فريق", category: "governance" },
      { path: "/dashboard/approvals", labelAr: "موافقات الحوكمة", labelEn: "Governance Approvals", keywords: "approvals dual control موافقات حوكمة", category: "governance" },
      { path: "/dashboard/audit-logs", labelAr: "سجل التدقيق الأمني", labelEn: "Security Audit Logs", keywords: "audit logs security سجل تدقيق", category: "governance" },
      { path: "/dashboard/security", labelAr: "الأمان وسياسة MFA", labelEn: "Security & MFA Policy", keywords: "security mfa policy امان مصادقة اعدادات", category: "governance" },
      { path: "/dashboard/profile", labelAr: "الملف الشخصي", labelEn: "My Profile", keywords: "profile account password ملف شخصي", category: "governance" },
    ],
    [],
  );

  const results = useMemo(() => {
    const permittedRoutes = allRoutes.filter(item => navigationAllowed(item.path, hasAny, loading));
    const term = query.trim().toLowerCase();
    if (!term) return permittedRoutes.slice(0, 7);
    return permittedRoutes.filter(
      (item) =>
        item.labelAr.toLowerCase().includes(term) ||
        item.labelEn.toLowerCase().includes(term) ||
        item.path.toLowerCase().includes(term) ||
        item.keywords.toLowerCase().includes(term),
    );
  }, [query, allRoutes, loading, hasAny]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (item: QuickJumpItem) => {
    setQuery("");
    setShowResults(false);
    router.push(item.path);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showResults || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[selectedIndex]) handleSelect(results[selectedIndex]);
    } else if (e.key === "Escape") {
      setShowResults(false);
      inputRef.current?.blur();
    }
  };

  const categoryIcon = (category: QuickJumpItem["category"]) => {
    switch (category) {
      case "tenants":
        return <Building2 className="w-4 h-4 text-[var(--primary)]" />;
      case "billing":
        return <Receipt className="w-4 h-4 text-emerald-700" />;
      case "support":
        return <LifeBuoy className="w-4 h-4 text-amber-700" />;
      case "marketing":
        return <Globe className="w-4 h-4 text-sky-700" />;
      default:
        return <Shield className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative hidden md:block flex-1 min-w-[220px] lg:min-w-[260px] max-w-md"
      onKeyDown={handleKeyDown}
    >
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex h-9 w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/90 px-3 hover:bg-slate-50 focus-within:bg-white focus-within:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)]/15 transition-all cursor-text"
      >
        <Search aria-hidden="true" className="w-4 h-4 shrink-0 text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          aria-label={isAr ? "الانتقال السريع" : "Quick jump"}
          placeholder={isAr ? "انتقال سريع للأقسام…" : "Quick jump to any section…"}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowResults(true);
          }}
          onFocus={() => setShowResults(true)}
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none text-start"
        />

        <div className="flex items-center gap-1.5 shrink-0">
          {query && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label={isAr ? "مسح البحث" : "Clear search"}
              className="inline-flex h-5 w-5 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <kbd
            aria-hidden="true"
            dir="ltr"
            className="inline-flex items-center shrink-0 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold leading-none text-slate-500 shadow-2xs select-none whitespace-nowrap"
          >
            Ctrl K
          </kbd>
        </div>
      </div>

      {showResults && (
        <div className="absolute start-0 top-11 z-50 w-full min-w-[280px] bg-white rounded-2xl border border-slate-200/90 shadow-xl overflow-hidden py-1.5 max-h-[360px] overflow-y-auto">
          {results.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {results.map((item, idx) => (
                <button
                  key={item.path}
                  type="button"
                  onMouseDown={() => handleSelect(item)}
                  className={cn(
                    "w-full px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors text-start",
                    idx === selectedIndex
                      ? "bg-[var(--primary-soft)] text-slate-900"
                      : "text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
                      {item.path === "/dashboard/reports" ? (
                        <BarChart3 className="w-4 h-4 text-[var(--primary)]" />
                      ) : item.path === "/dashboard" ? (
                        <LayoutDashboard className="w-4 h-4 text-[var(--primary)]" />
                      ) : (
                        categoryIcon(item.category)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {isAr ? item.labelAr : item.labelEn}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono truncate text-start">
                        <span dir="ltr" className="inline-block max-w-full align-bottom truncate">
                          {item.path}
                        </span>
                      </p>
                    </div>
                  </div>
                  {idx === selectedIndex && (
                    <CornerDownLeft className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 font-medium">
              {isAr ? "لا توجد صفحات مطابقة." : "No matching sections found."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Header({ onOpenSidebar }: { onOpenSidebar?: () => void }) {
  const { user, isRoot } = useProviderAuthz();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale, setLocale } = useLanguage();
  const isAr = locale === "ar";
  useEffect(() => { const close = (event: MouseEvent) => { if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false); }; document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close); }, []);
  async function signOut() { try { await providerSend("/api/v1/super/auth/logout", "POST", {}); } catch { /* session may already be gone */ } router.replace("/login"); }

  const titles: Record<string, string> = {
    "/dashboard": t("dashboard"),
    "/dashboard/companies": t("companies"),
    "/dashboard/plans": t("plans"),
    "/dashboard/subscriptions": t("subscriptions"),
    "/dashboard/billing/quotations": isAr ? "عروض أسعار الشركات" : "B2B Quotations",
    "/dashboard/billing/invoices": isAr ? "فواتير الاشتراكات" : "Subscription Invoices",
    "/dashboard/users": t("adminUsers"),
    "/dashboard/approvals": isAr ? "الموافقات" : "Approvals",
    "/dashboard/reports": isAr ? "التقارير والتحليلات" : "Reports & Analytics",
    "/dashboard/audit-logs": t("auditLogs"),
    "/dashboard/security": isAr ? "الأمان وسياسة MFA" : "Security & MFA Policy",
    "/dashboard/security/mfa": isAr ? "إعداد المصادقة الثنائية" : "MFA Setup",
    "/dashboard/tickets": isAr ? "مركز الدعم الفني" : "Support Center",
    "/dashboard/broadcasts": isAr ? "التعميمات والإعلانات" : "System Broadcasts",
    "/dashboard/marketing": isAr ? "استوديو الموقع التسويقي" : "Marketing CMS Studio",
    "/dashboard/marketing/inquiries": isAr ? "صندوق طلبات التواصل" : "Contact Inquiries",
    "/dashboard/notifications": isAr ? "الإشعارات" : "Notifications",
    "/dashboard/profile": t("profile"),
  };

  const resolveTitle = (path: string): string => {
    if (titles[path]) return titles[path];
    const match = Object.keys(titles)
      .filter((k) => k !== "/dashboard" && path.startsWith(`${k}/`))
      .sort((a, b) => b.length - a.length)[0];
    return match ? titles[match] : t("dashboard");
  };

  const title = resolveTitle(pathname || "/dashboard");
  const isOverview = pathname === "/dashboard";

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 select-none print:hidden">
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label={isAr ? "إخفاء أو إظهار القائمة" : "Toggle Sidebar"}
          className="p-2 -ms-1.5 sm:-ms-2 shrink-0 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Clean Breadcrumb (PageHeader owns the sole h1 on every screen) */}
        <nav
          aria-label={isAr ? "مسار الصفحة" : "Breadcrumb"}
          className="flex items-center gap-1.5 sm:gap-2 text-sm min-w-0 shrink"
        >
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className={`font-medium truncate transition-colors ${
              isOverview ? "font-bold text-slate-900" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t("dashboard")}
          </button>
          {!isOverview && (
            <>
              <span aria-hidden="true" className="text-slate-300 shrink-0">
                /
              </span>
              <span className="font-semibold text-[var(--primary)] truncate">{title}</span>
            </>
          )}
        </nav>

        <Suspense
          fallback={
            <div className="hidden md:block flex-1 min-w-[220px] max-w-md h-9 bg-slate-100 rounded-xl animate-pulse" />
          }
        >
          <QuickJumpSearch />
        </Suspense>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setLocale(isAr ? "en" : "ar")}
          className="h-9 px-2.5 sm:px-3 border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold rounded-xl transition-colors text-slate-700 shadow-2xs whitespace-nowrap"
        >
          {isAr ? "English" : "العربية"}
        </button>

        <ProviderNotificationBell />
        <div ref={profileRef} className="relative"><button type="button" aria-expanded={profileOpen} aria-label={isAr ? "قائمة الحساب" : "Account menu"} onClick={() => setProfileOpen(value => !value)} className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"><UserRound className="h-4 w-4"/></span><span className="hidden max-w-28 truncate text-xs font-semibold sm:inline">{user?.display_name || user?.email || t("superAdmin")}</span><ChevronDown className={cn("h-3.5 w-3.5 transition-transform", profileOpen && "rotate-180")}/></button>{profileOpen && <div className="absolute end-0 top-11 z-50 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl text-start dark:border-slate-700 dark:bg-slate-900"><div className="border-b border-slate-100 px-3 py-2 dark:border-slate-700"><p className="truncate text-sm font-bold">{user?.display_name || user?.email}</p><p className="truncate text-xs text-slate-500" dir="ltr">{user?.email}</p>{isRoot && <span className="mt-1 inline-flex items-center gap-1 text-xs text-amber-700"><Crown className="h-3 w-3"/>{isAr ? "مدير جذري" : "Root"}</span>}</div><Link href="/dashboard/profile" onClick={() => setProfileOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"><UserRound className="h-4 w-4"/>{isAr ? "الملف الشخصي وكلمة المرور" : "Profile & Password"}</Link><Link href="/dashboard/security/mfa" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"><KeyRound className="h-4 w-4"/>{isAr ? "المصادقة الثنائية 2FA" : "Two-Factor Authentication"}</Link><button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4"/>{isAr ? "تسجيل الخروج" : "Sign Out"}</button></div>}</div>
      </div>
    </header>
  );
}
