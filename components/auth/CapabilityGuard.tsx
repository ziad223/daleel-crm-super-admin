"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useProviderAuthz } from "./ProviderAuthorizationProvider";

export const providerRouteCapabilities: Record<string, string[]> = {
  "/dashboard/companies": ["company.provision", "company.lifecycle.manage", "company.subscription.manage"],
  "/dashboard/plans": ["plans.manage", "company.subscription.manage"],
  "/dashboard/subscriptions": ["company.subscription.manage", "plans.manage"],
  "/dashboard/billing/quotations": ["billing.view", "billing.manage", "company.subscription.manage", "plans.manage"],
  "/dashboard/billing/invoices": ["billing.view", "billing.manage", "company.subscription.manage", "plans.manage"],
  "/dashboard/marketing": ["marketing.manage", "plans.manage", "company.subscription.manage"],
  "/dashboard/marketing/inquiries": ["marketing.manage", "plans.manage", "company.subscription.manage", "company.provision"],
  "/dashboard/tickets": ["support.manage"],
  "/dashboard/broadcasts": ["broadcasts.manage"],
  "/dashboard/reports": ["reports.view", "company.subscription.manage", "plans.manage", "company.provision", "company.lifecycle.manage"],
  "/dashboard/users": ["provider.team.manage"],
  "/dashboard/approvals": ["provider.approval.review", "company.provision"],
  "/dashboard/audit-logs": ["audit.view", "provider.approval.review", "provider.team.manage", "company.lifecycle.manage"],
  "/dashboard/security": ["security.manage", "provider.team.manage"],
};
export function CapabilityGuard({ requiredCapabilities, children }: { requiredCapabilities: string[]; children: React.ReactNode }) {
  const { loading, hasAny } = useProviderAuthz();
  const ar = useLanguage().locale === "ar";
  if (loading) return <div className="space-y-3 animate-pulse"><div className="h-12 rounded-xl bg-slate-200/70"/><div className="h-56 rounded-2xl bg-slate-200/50"/></div>;
  if (hasAny(requiredCapabilities)) return <>{children}</>;
  return <div className="mx-auto mt-14 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900"><ShieldAlert className="mx-auto mb-4 h-10 w-10 text-amber-500"/><h1 className="text-xl font-bold">{ar ? "غير مصرح بالوصول" : "Access Restricted"}</h1><p className="mt-2 text-sm text-slate-500">{ar ? "ليست لديك الصلاحية اللازمة لعرض هذه الصفحة." : "Your account does not have access to this page."}</p><Link href="/dashboard" className="btn-primary mt-5 inline-flex">{ar ? "العودة للوحة التحكم" : "Back to Dashboard"}</Link></div>;
}
export function CapabilityAction({ requiredCapabilities, children }: { requiredCapabilities: string[]; children: React.ReactNode }) {
  const { loading, hasAny } = useProviderAuthz();
  return !loading && hasAny(requiredCapabilities) ? <>{children}</> : null;
}
export function ProviderRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/dashboard/security/mfa") return <>{children}</>;
  const route = Object.keys(providerRouteCapabilities).sort((a,b) => b.length-a.length).find(path => pathname === path || pathname.startsWith(`${path}/`));
  return route ? <CapabilityGuard requiredCapabilities={providerRouteCapabilities[route]}>{children}</CapabilityGuard> : <>{children}</>;
}
