"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Building2, CreditCard, Package, Receipt, FileText, Inbox, Globe, LifeBuoy, Megaphone, BarChart3, Users, ClipboardList, Shield, ChevronDown, LogOut, X, Crown, type LucideIcon } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";
import { providerSend } from "@/lib/provider-api";
import { useProviderAuthz } from "@/components/auth/ProviderAuthorizationProvider";
import { approvalCapabilities, inquiryCapabilities } from "@/lib/providerNavigation";

type Item = { href: string; ar: string; en: string; icon: LucideIcon; caps?: string[] };
type Group = { key: string; ar: string; en: string; icon: LucideIcon; items: Item[] };
const groups: Group[] = [
  { key: "companies", ar: "الشركات والاشتراكات", en: "Companies & Subscriptions", icon: Building2, items: [
    { href: "/dashboard/companies", ar: "الشركات والمساحات", en: "Companies", icon: Building2, caps: ["company.provision", "company.lifecycle.manage", "company.subscription.manage"] },
    { href: "/dashboard/subscriptions", ar: "الاشتراكات والحدود", en: "Subscriptions", icon: CreditCard, caps: ["company.subscription.manage"] },
    { href: "/dashboard/plans", ar: "الباقات والعملات", en: "Plans & Currencies", icon: Package, caps: ["plans.manage", "company.subscription.manage"] },
  ] },
  { key: "billing", ar: "الفوترة B2B", en: "B2B Billing", icon: Receipt, items: [
    { href: "/dashboard/billing/invoices", ar: "فواتير الاشتراكات", en: "Subscription Invoices", icon: Receipt, caps: ["billing.view", "billing.manage", "company.subscription.manage", "plans.manage"] },
    { href: "/dashboard/billing/quotations", ar: "عروض الأسعار", en: "B2B Quotations", icon: FileText, caps: ["billing.view", "billing.manage", "company.subscription.manage", "plans.manage"] },
  ] },
  { key: "growth", ar: "النمو والدعم", en: "Growth & Support", icon: Globe, items: [
    { href: "/dashboard/marketing/inquiries", ar: "طلبات التواصل", en: "Inquiries", icon: Inbox, caps: inquiryCapabilities },
    { href: "/dashboard/marketing", ar: "الموقع التسويقي", en: "Marketing CMS", icon: Globe, caps: ["marketing.manage", "plans.manage", "company.subscription.manage"] },
    { href: "/dashboard/tickets", ar: "تذاكر الدعم", en: "Support Tickets", icon: LifeBuoy, caps: ["support.manage"] },
    { href: "/dashboard/broadcasts", ar: "التعميمات", en: "Broadcasts", icon: Megaphone, caps: ["broadcasts.manage"] },
  ] },
  { key: "team", ar: "الفريق والأمان", en: "Team & Security", icon: Shield, items: [
    { href: "/dashboard/users", ar: "مشرفو المنصة والصلاحيات", en: "Platform Admins", icon: Users, caps: ["provider.team.manage"] },
    { href: "/dashboard/approvals", ar: "الموافقات", en: "Approvals", icon: ClipboardList, caps: approvalCapabilities },
    { href: "/dashboard/security", ar: "سياسات الأمان و2FA", en: "Security & MFA", icon: Shield, caps: ["security.manage", "provider.team.manage"] },
    { href: "/dashboard/audit-logs", ar: "سجل التدقيق", en: "Audit Logs", icon: ClipboardList, caps: ["audit.view", "provider.approval.review", "provider.team.manage", "company.lifecycle.manage"] },
  ] },
];
const reports: Item = { href: "/dashboard/reports", ar: "التقارير", en: "Reports", icon: BarChart3, caps: ["reports.view", "company.subscription.manage", "plans.manage", "company.provision", "company.lifecycle.manage"] };

export default function Sidebar({ mobileOpen, desktopCollapsed, onClose }: { mobileOpen: boolean; desktopCollapsed: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, t } = useLanguage();
  const ar = locale === "ar";
  const { loading, hasAny, user, isRoot } = useProviderAuthz();
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const permitted = (item: Item) => !item.caps || (!loading && hasAny(item.caps));
  useEffect(() => {
    const group = groups.find(entry => entry.items.some(item => pathname === item.href || pathname.startsWith(`${item.href}/`)));
    setOpenGroup(group?.key ?? null);
  }, [pathname]);
  const active = (item: Item) => pathname === item.href || pathname.startsWith(`${item.href}/`);
  const link = (item: Item, nested = false, isOpen = true): ReactNode => <Link key={item.href} href={item.href} tabIndex={isOpen ? 0 : -1} onClick={() => { if (window.innerWidth < 1024) onClose(); }} className={cn("sidebar-link min-h-10", nested && "text-[13px]", active(item) && "active")}><item.icon className="h-4 w-4 shrink-0 opacity-90"/><span className="truncate">{ar ? item.ar : item.en}</span></Link>;
  async function signOut() { try { await providerSend("/api/v1/super/auth/logout", "POST", {}); } catch { /* session may already be gone */ } router.replace("/login"); }

  return <>
    {mobileOpen && <div onClick={onClose} className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs lg:hidden print:hidden" />}
    <aside className={cn("fixed top-0 z-50 flex h-screen w-[260px] flex-col border-slate-800/80 bg-[var(--sidebar)] text-white transition-transform duration-300 ease-in-out lg:z-40 print:hidden", ar ? cn("right-0 border-l", mobileOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0", desktopCollapsed ? "lg:translate-x-full" : "lg:translate-x-0") : cn("left-0 border-r", mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0", desktopCollapsed ? "lg:-translate-x-full" : "lg:translate-x-0"))}>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4"><div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-400/35 bg-[var(--primary)] font-extrabold">{ar ? "ن" : "N"}</div><div className="min-w-0 text-start"><div className="truncate text-sm font-bold">{t("platformName")}</div><div className="text-[11px] text-slate-400">{ar ? "لوحة إدارة المنصة" : "SUPER ADMIN"}</div></div></div><button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden" aria-label={ar ? "إغلاق القائمة" : "Close sidebar"}><X className="h-4 w-4"/></button></div>
      <nav aria-label={ar ? "تنقل المنصة" : "Platform navigation"} className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {link({ href: "/dashboard", ar: "لوحة القيادة", en: "Platform Overview", icon: LayoutDashboard })}
        {groups.slice(0, 3).map(group => renderGroup(group))}
        {permitted(reports) && link(reports)}
        {renderGroup(groups[3])}
      </nav>
      <div className="flex items-center gap-1 border-t border-white/10 p-3"><Link href="/dashboard/profile" onClick={onClose} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 hover:bg-white/10"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-400/25 bg-blue-500/20 text-xs font-bold text-blue-200">{(user?.display_name || user?.email || "A").slice(0, 1).toUpperCase()}</div><div className="min-w-0 text-start"><div className="truncate text-xs font-semibold">{user?.display_name || user?.email || t("superAdmin")}</div>{isRoot && <div className="flex items-center gap-1 text-[10px] text-amber-300"><Crown className="h-3 w-3"/>{ar ? "مدير جذري" : "Root"}</div>}</div></Link><button type="button" aria-label={t("logout")} onClick={() => void signOut()} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><LogOut className={cn("h-4 w-4", ar && "rotate-180")}/></button></div>
    </aside>
  </>;

  function renderGroup(group: Group) {
    const items = group.items.filter(permitted);
    if (!items.length) return null;
    if (items.length === 1) return <div key={group.key}>{link(items[0])}</div>;
    const expanded = openGroup === group.key;
    return <div key={group.key} className="min-w-0"><button type="button" aria-expanded={expanded} onClick={() => setOpenGroup(expanded ? null : group.key)} className={cn("sidebar-link w-full min-h-10", items.some(active) && "text-white")}><group.icon className="h-4 w-4 shrink-0 opacity-90"/><span className="min-w-0 flex-1 truncate text-start">{ar ? group.ar : group.en}</span><ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", expanded && "rotate-180")}/></button><div aria-hidden={!expanded} className={cn("grid transition-[grid-template-rows] duration-300 ease-in-out", expanded ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]")}><div className="min-h-0 overflow-hidden"><div className="ms-5 mt-1 space-y-0.5 border-s border-white/20 ps-2">{items.map(item => link(item, true, expanded))}</div></div></div></div>;
  }
}
