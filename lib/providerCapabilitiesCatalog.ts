export type CapabilityMeta = { key: string; ar: string; en: string; descriptionAr: string; descriptionEn: string };
export const providerCapabilityGroups: Array<{ ar: string; en: string; capabilities: CapabilityMeta[] }> = [
  { ar: "الشركات والاشتراكات", en: "Companies & Subscriptions", capabilities: [
    { key: "company.provision", ar: "إنشاء الشركات", en: "Provision Companies", descriptionAr: "إنشاء مساحات الشركات الجديدة.", descriptionEn: "Create new company workspaces." },
    { key: "company.lifecycle.manage", ar: "دورة حياة الشركات", en: "Company Lifecycle", descriptionAr: "إدارة حالة الشركات وإيقافها.", descriptionEn: "Manage company status and lifecycle." },
    { key: "company.recover", ar: "استعادة الشركات", en: "Company Recovery", descriptionAr: "استعادة وصول الشركات عند الحاجة.", descriptionEn: "Recover company access when needed." },
    { key: "plans.manage", ar: "إدارة الباقات", en: "Manage Plans", descriptionAr: "تعديل الباقات والأسعار.", descriptionEn: "Edit plans and pricing." },
    { key: "company.subscription.manage", ar: "إدارة الاشتراكات", en: "Manage Subscriptions", descriptionAr: "إدارة اشتراكات الشركات.", descriptionEn: "Manage company subscriptions." },
  ] },
  { ar: "الفوترة والتقارير", en: "Billing & Analytics", capabilities: [
    { key: "billing.view", ar: "عرض الفوترة", en: "View Billing", descriptionAr: "عرض عروض الأسعار والفواتير.", descriptionEn: "View quotations and invoices." },
    { key: "billing.manage", ar: "إدارة الفوترة", en: "Manage Billing", descriptionAr: "إنشاء وتعديل مستندات الفوترة.", descriptionEn: "Create and edit billing documents." },
    { key: "reports.view", ar: "عرض التقارير", en: "View Reports", descriptionAr: "اطلاع على تقارير المنصة.", descriptionEn: "View platform reports." },
  ] },
  { ar: "النمو والدعم", en: "Growth & Support", capabilities: [
    { key: "marketing.manage", ar: "إدارة التسويق", en: "Manage Marketing", descriptionAr: "تحرير محتوى الموقع وطلبات التواصل.", descriptionEn: "Manage site content and inquiries." },
    { key: "support.manage", ar: "إدارة الدعم", en: "Manage Support", descriptionAr: "متابعة تذاكر دعم الشركات.", descriptionEn: "Handle company support tickets." },
    { key: "broadcasts.manage", ar: "إدارة التعميمات", en: "Manage Broadcasts", descriptionAr: "إنشاء ونشر رسائل المنصة.", descriptionEn: "Create and publish platform messages." },
  ] },
  { ar: "الفريق والحوكمة والأمان", en: "Team, Governance & Security", capabilities: [
    { key: "provider.team.manage", ar: "إدارة فريق المنصة", en: "Manage Platform Team", descriptionAr: "إدارة المشرفين وصلاحياتهم.", descriptionEn: "Manage administrators and their access." },
    { key: "provider.approval.review", ar: "مراجعة الموافقات", en: "Review Approvals", descriptionAr: "مراجعة طلبات العمليات الحساسة.", descriptionEn: "Review sensitive operation requests." },
    { key: "security.manage", ar: "إدارة الأمان", en: "Manage Security", descriptionAr: "تعديل سياسات أمان المنصة.", descriptionEn: "Edit platform security policies." },
    { key: "audit.view", ar: "عرض سجل التدقيق", en: "View Audit Log", descriptionAr: "اطلاع على أحداث الأمان والتدقيق.", descriptionEn: "View security and audit events." },
    { key: "provider.root", ar: "مشرف جذري", en: "Root Administrator", descriptionAr: "صلاحية شاملة عالية الحساسية؛ تمنح للمشرفين الموثوقين فقط.", descriptionEn: "Full high privilege access; grant only to trusted administrators." },
  ] },
];
export const providerCapabilityCatalog = Object.fromEntries(providerCapabilityGroups.flatMap(group => group.capabilities.map(cap => [cap.key, cap]))) as Record<string, CapabilityMeta>;
export function capabilityLabel(key: string, locale: string): string { const meta = providerCapabilityCatalog[key]; return meta ? (locale === "ar" ? meta.ar : meta.en) : (locale === "ar" ? "صلاحية إضافية" : "Additional capability"); }
export const providerCapabilityPresets = [
  { ar: "موظف دعم فني", en: "Support Agent", keys: ["support.manage"] },
  { ar: "مسؤول فوترة واشتراكات", en: "Billing Officer", keys: ["billing.view", "billing.manage", "company.subscription.manage"] },
  { ar: "مدير تسويق", en: "Marketing Manager", keys: ["marketing.manage", "broadcasts.manage"] },
  { ar: "مشرف عمليات", en: "Operations Admin", keys: ["company.provision", "company.lifecycle.manage", "reports.view"] },
];
