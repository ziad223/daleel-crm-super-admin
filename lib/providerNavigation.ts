export const inquiryCapabilities = ["marketing.manage", "plans.manage", "company.subscription.manage"];
export const approvalCapabilities = ["provider.approval.review"];

export const providerNavigationCapabilities: Record<string, string[]> = {
  "/dashboard/companies": ["company.provision", "company.lifecycle.manage", "company.subscription.manage"],
  "/dashboard/subscriptions": ["company.subscription.manage"],
  "/dashboard/plans": ["plans.manage", "company.subscription.manage"],
  "/dashboard/billing/invoices": ["billing.view", "billing.manage", "company.subscription.manage", "plans.manage"],
  "/dashboard/billing/quotations": ["billing.view", "billing.manage", "company.subscription.manage", "plans.manage"],
  "/dashboard/marketing/inquiries": inquiryCapabilities,
  "/dashboard/marketing": ["marketing.manage", "plans.manage", "company.subscription.manage"],
  "/dashboard/tickets": ["support.manage"],
  "/dashboard/broadcasts": ["broadcasts.manage"],
  "/dashboard/reports": ["reports.view", "company.subscription.manage", "plans.manage", "company.provision", "company.lifecycle.manage"],
  "/dashboard/users": ["provider.team.manage"],
  "/dashboard/approvals": approvalCapabilities,
  "/dashboard/security": ["security.manage", "provider.team.manage"],
  "/dashboard/audit-logs": ["audit.view", "provider.approval.review", "provider.team.manage", "company.lifecycle.manage"],
};

export function navigationAllowed(path: string, hasAny: (caps: string[]) => boolean, loading: boolean): boolean {
  if (path === "/dashboard" || path === "/dashboard/profile" || path === "/dashboard/notifications" || path === "/dashboard/security/mfa") return true;
  if (loading) return false;
  const route = Object.keys(providerNavigationCapabilities).sort((a, b) => b.length - a.length).find(key => path === key || path.startsWith(`${key}/`));
  return route ? hasAny(providerNavigationCapabilities[route]) : false;
}
