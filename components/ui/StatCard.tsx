"use client";

import React from "react";

export type StatCardTone =
  | "primary"
  | "emerald"
  | "amber"
  | "blue"
  | "violet"
  | "rose"
  | "slate";

export interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  tone?: StatCardTone;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatCardTone, string> = {
  primary: "bg-blue-50 text-[var(--primary)] dark:bg-blue-950/50 dark:text-blue-300",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300",
  blue: "bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300",
  violet: "bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

export function StatCard({
  label,
  value,
  icon,
  tone = "primary",
  subtitle,
  badge,
  className = "",
}: StatCardProps) {
  return (
    <div className={`stat-card flex items-start justify-between gap-4 text-start ${className}`.trim()}>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </p>
          {badge}
        </div>
        <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
          {value}
        </p>
        {subtitle && (
          <div className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</div>
        )}
      </div>
      {icon && (
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TONE_CLASSES[tone]}`}
        >
          {icon}
        </div>
      )}
    </div>
  );
}
