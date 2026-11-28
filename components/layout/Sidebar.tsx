"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Package,
  CreditCard,
  Users,
  Shield,
  ClipboardList,
  User,
  LogOut,
  X,
  FileText,
  Receipt,
  LifeBuoy,
  Megaphone,
  Bell,
  BarChart3,
  Globe,
  Inbox,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";
import { useProviderAuthz } from "@/components/auth/ProviderAuthorizationProvider";
import { providerRouteCapabilities } from "@/components/auth/CapabilityGuard";

type SidebarProps = {
  mobileOpen: boolean;
  desktopCollapsed: boolean;
  onClose: () => void;
};

type MenuItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

type MenuGroup = {
  title: string;
  items: MenuItem[];
};

export default function Sidebar({ mobileOpen, desktopCollapsed, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";
  const { loading, hasAny } = useProviderAuthz();

  const groups: MenuGroup[] = [
    {
      title: isAr ? "نظرة عامة والشركات" : "Overview & Tenants",
      items: [
        { href: "/dashboard", label: t("dashboard"), icon: LayoutDashboard, exact: true },
        { href: "/dashboard/companies", label: t("companies"), icon: Building2 },
        { href: "/dashboard/reports", label: isAr ? "التقارير والتحليلات" : "Reports & Analytics", icon: BarChart3 },
      ],
    },
    {
      title: isAr ? "الباقات والفوترة" : "Plans & Billing",
      items: [
        { href: "/dashboard/plans", label: t("plans"), icon: Package },
        { href: "/dashboard/subscriptions", label: t("subscriptions"), icon: CreditCard },
        { href: "/dashboard/billing/quotations", label: isAr ? "عروض أسعار الشركات" : "B2B Quotations", icon: FileText },
        { href: "/dashboard/billing/invoices", label: isAr ? "فواتير الاشتراكات" : "Subscription Invoices", icon: Receipt },
      ],
    },
    {
      title: isAr ? "التسويق والتواصل" : "Growth & Support",
      items: [
        { href: "/dashboard/marketing", label: isAr ? "الموقع التسويقي" : "Marketing CMS", icon: Globe, exact: true },
        { href: "/dashboard/marketing/inquiries", label: isAr ? "طلبات التواصل" : "Contact Inquiries", icon: Inbox },
        { href: "/dashboard/tickets", label: isAr ? "مركز الدعم الفني" : "Support Center", icon: LifeBuoy },
        { href: "/dashboard/broadcasts", label: isAr ? "التعميمات والإعلانات" : "System Broadcasts", icon: Megaphone },
        { href: "/dashboard/notifications", label: isAr ? "الإشعارات" : "Notifications", icon: Bell },
      ],
    },
    {
      title: isAr ? "الحوكمة والأمان" : "Governance & Security",
      items: [
        { href: "/dashboard/users", label: t("adminUsers"), icon: Users },
        { href: "/dashboard/approvals", label: isAr ? "الموافقات" : "Approvals", icon: ClipboardList },
        { href: "/dashboard/audit-logs", label: t("auditLogs"), icon: ClipboardList },
        { href: "/dashboard/security", label: isAr ? "الأمان" : "Security", icon: Shield },
        { href: "/dashboard/profile", label: t("profile"), icon: User },
      ],
    },
  ];

  const visibleGroups = groups.map(group => ({ ...group, items: group.items.filter(item => loading ? item.href === "/dashboard" || item.href === "/dashboard/profile" : !providerRouteCapabilities[item.href] || hasAny(providerRouteCapabilities[item.href])) })).filter(group => group.items.length > 0);
  return (
    <>
      {mobileOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs lg:hidden cursor-pointer print:hidden"
        />
      )}

      <aside
        className={cn(
          "fixed top-0 z-50 h-screen w-[260px] bg-[var(--sidebar)] text-white flex flex-col border-slate-800/80 transition-transform duration-300 ease-in-out lg:z-40 print:hidden",
          isAr
            ? cn(
                "right-0 border-l",
                mobileOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0",
                desktopCollapsed ? "lg:translate-x-full" : "lg:translate-x-0",
              )
            : cn(
                "left-0 border-r",
                mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
                desktopCollapsed ? "lg:-translate-x-full" : "lg:translate-x-0",
              ),
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary)] border border-blue-400/35 text-white flex items-center justify-center font-extrabold text-base shrink-0 shadow-xs">
              {isAr ? "ن" : "N"}
            </div>
            <div className="min-w-0 text-start">
              <div className="font-bold text-sm text-white truncate leading-snug">
                {t("platformName")}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>{isAr ? "لوحة إدارة المنصة" : "SUPER ADMIN"}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق القائمة" : "Close sidebar"}
            className="p-1.5 hover:bg-white/10 rounded-lg lg:hidden text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto py-3.5 px-3 space-y-4">
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 text-[11px] font-semibold text-slate-400/90 text-start">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        if (window.innerWidth < 1024) onClose();
                      }}
                      className={cn("sidebar-link", isActive && "active")}
                    >
                      <Icon className="w-4 h-4 shrink-0 opacity-90" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Footer */}
        <div className="p-3.5 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/25 flex items-center justify-center text-xs font-bold text-blue-200 shrink-0">
              {isAr ? "م" : "A"}
            </div>
            <div className="flex-1 min-w-0 text-start">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {t("superAdmin")}
              </div>
            </div>
            <button
              type="button"
              aria-label={t("logout")}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              onClick={async () => {
                const csrf = await fetch("/api/sanctum/csrf-cookie", {
                  credentials: "same-origin",
                  cache: "no-store",
                });
                const token = document.cookie
                  .split("; ")
                  .find((part) => part.startsWith("XSRF-TOKEN="))
                  ?.slice(11);
                if (csrf.ok && token) {
                  await fetch("/api/v1/super/auth/logout", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                      Accept: "application/json",
                      "X-XSRF-TOKEN": decodeURIComponent(token),
                    },
                  });
                }
                router.replace("/login");
              }}
            >
              <LogOut className={`w-4 h-4 ${isAr ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
