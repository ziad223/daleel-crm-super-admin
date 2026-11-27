"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Building2, Package, CreditCard,
  Users, Shield, ClipboardList, User, LogOut, X,
  FileText, Receipt, LifeBuoy, Megaphone, Bell, BarChart3,
  Globe, Inbox
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";

type SidebarProps = {
  mobileOpen: boolean;
  desktopCollapsed: boolean;
  onClose: () => void;
};

export default function Sidebar({ mobileOpen, desktopCollapsed, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale } = useLanguage();

  const menu = [
    { href: "/dashboard", label: t("dashboard"), icon: LayoutDashboard },
    { href: "/dashboard/companies", label: t("companies"), icon: Building2 },
    { href: "/dashboard/plans", label: t("plans"), icon: Package },
    { href: "/dashboard/subscriptions", label: t("subscriptions"), icon: CreditCard },
    { href: "/dashboard/billing/quotations", label: locale === "ar" ? "عروض أسعار الشركات" : "B2B Quotations", icon: FileText },
    { href: "/dashboard/billing/invoices", label: locale === "ar" ? "فواتير الاشتراكات" : "Subscription Invoices", icon: Receipt },
    { href: "/dashboard/tickets", label: locale === "ar" ? "مركز الدعم الفني" : "Support Center", icon: LifeBuoy },
    { href: "/dashboard/broadcasts", label: locale === "ar" ? "التعميمات والإعلانات" : "System Broadcasts", icon: Megaphone },
    { href: "/dashboard/marketing", label: locale === "ar" ? "الموقع التسويقي" : "Marketing CMS", icon: Globe },
    { href: "/dashboard/marketing/inquiries", label: locale === "ar" ? "طلبات التواصل" : "Contact Inquiries", icon: Inbox },
    { href: "/dashboard/notifications", label: locale === "ar" ? "الإشعارات" : "Notifications", icon: Bell },
    { href: "/dashboard/reports", label: locale === "ar" ? "التقارير والتحليلات" : "Reports & Analytics", icon: BarChart3 },
    { href: "/dashboard/users", label: t("adminUsers"), icon: Users },
    { href: "/dashboard/approvals", label: locale === "ar" ? "الموافقات" : "Approvals", icon: ClipboardList },
    { href: "/dashboard/audit-logs", label: t("auditLogs"), icon: ClipboardList },
    { href: "/dashboard/security", label: locale === "ar" ? "الأمان" : "Security", icon: Shield },
    { href: "/dashboard/profile", label: t("profile"), icon: User },
  ];

  return (
    <>
      {/* Mobile Drawer backdrop overlay */}
      {mobileOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs lg:hidden cursor-pointer print:hidden"
        />
      )}

      <aside 
        className={cn(
          "fixed top-0 z-50 h-screen w-[260px] bg-[var(--sidebar)] text-white flex flex-col transition-transform duration-300 ease-in-out lg:z-40 print:hidden",
          locale === "ar"
            ? cn(
                "right-0",
                mobileOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0",
                desktopCollapsed ? "lg:translate-x-full" : "lg:translate-x-0"
              )
            : cn(
                "left-0",
                mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
                desktopCollapsed ? "lg:-translate-x-full" : "lg:translate-x-0"
              )
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-5 h-[64px] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center font-bold text-lg shadow-lg shadow-emerald-500/30 border border-emerald-400">
              د
            </div>
            <div>
              <div className="font-bold text-[15px] tracking-tight">{t("platformName")}</div>
              <div className="text-[10px] text-emerald-400 font-medium tracking-wider">SUPER ADMIN</div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg lg:hidden cursor-pointer">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {menu.map((item) => {
            const isExactOnly = item.href === "/dashboard" || item.href === "/dashboard/marketing";
            const isActive = isExactOnly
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
                className={cn("sidebar-link cursor-pointer", isActive && "active")}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-sm font-bold text-emerald-400">
              أ
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{t("superAdmin")}</div>
            </div>
            <button type="button" className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer" onClick={async () => {
              const csrf = await fetch("/api/sanctum/csrf-cookie", { credentials: "same-origin", cache: "no-store" });
              const token = document.cookie.split("; ").find((part) => part.startsWith("XSRF-TOKEN="))?.slice(11);
              if (csrf.ok && token) {
                await fetch("/api/v1/super/auth/logout", { method: "POST", credentials: "same-origin", headers: { Accept: "application/json", "X-XSRF-TOKEN": decodeURIComponent(token) } });
              }
              router.replace("/login");
            }}>
              <LogOut className="w-3.5 h-3.5 text-slate-500" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
