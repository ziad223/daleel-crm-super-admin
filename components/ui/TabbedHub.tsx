"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export type HubTab = { key: string; label: string; icon?: ReactNode; badge?: string | number; allowed: boolean };

function TabbedHubContent({ tabs, children }: { tabs: HubTab[]; children: (activeKey: string) => ReactNode }) {
  const ar = useLanguage().locale === "ar";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const visible = tabs.filter(tab => tab.allowed);
  const requested = searchParams.get("tab");
  const active = visible.find(tab => tab.key === requested)?.key ?? visible[0]?.key;

  useEffect(() => {
    if (!active || requested === active) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", active);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [active, pathname, requested, router, searchParams]);

  if (!active) return null;
  return <div className="space-y-6">
    {visible.length > 1 && <div role="tablist" aria-label={ar ? "أقسام الصفحة" : "Workspace tabs"} className="flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs dark:border-slate-700 dark:bg-slate-900">
      {visible.map(tab => <button key={tab.key} role="tab" aria-selected={active === tab.key} type="button" onClick={() => { const next = new URLSearchParams(searchParams.toString()); next.set("tab", tab.key); router.replace(`${pathname}?${next.toString()}`, { scroll: false }); }} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${active === tab.key ? "bg-[var(--primary)] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{tab.icon}{tab.label}{tab.badge !== undefined && <span className={active === tab.key ? "rounded-full bg-white/15 px-1.5 text-xs" : "rounded-full bg-slate-100 px-1.5 text-xs dark:bg-slate-800"}>{tab.badge}</span>}</button>)}
    </div>}
    <div role="tabpanel">{children(active)}</div>
  </div>;
}

export function TabbedHub(props: { tabs: HubTab[]; children: (activeKey: string) => ReactNode }) {
  return <Suspense fallback={<div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />}><TabbedHubContent {...props} /></Suspense>;
}
