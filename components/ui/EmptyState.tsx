"use client";

import React from "react";
import { FolderOpen, Search } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export interface EmptyStateProps {
  isSearch?: boolean;
  searchQuery?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({
  isSearch = false,
  searchQuery = "",
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <div className="flex flex-col items-center justify-center p-10 sm:p-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200/90 bg-slate-50 text-slate-400">
        {icon ? (
          icon
        ) : isSearch ? (
          <Search className="h-6 w-6 text-slate-400" strokeWidth={1.75} />
        ) : (
          <FolderOpen className="h-6 w-6 text-slate-400" strokeWidth={1.75} />
        )}
      </div>
      <h3 className="text-base font-bold text-slate-900">
        {title ??
          (isSearch
            ? isAr
              ? "لا توجد نتائج مطابقة"
              : "No matching results"
            : isAr
              ? "لا توجد بيانات مسجلة بعد"
              : "No records available yet")}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-500 leading-relaxed">
        {description ??
          (isSearch
            ? isAr
              ? `لم نتمكن من العثور على نتائج تطابق "${searchQuery}". جرّب تعديل البحث أو الفلاتر.`
              : `No items matched "${searchQuery}". Try adjusting your search or filter criteria.`
            : isAr
              ? "لا يوجد محتوى لعرضه في الوقت الحالي."
              : "There are no items to display right now.")}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
