"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, RefreshCw, AlertCircle, ShieldCheck, KeyRound, ShieldOff, X, Plus, Crown, Copy } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatNumber } from "@/lib/format";
import { createProviderMember, formatProviderError, grantProviderCapability, listProviderTeam, resetProviderMemberPassword, revokeProviderCapability, setProviderMemberStatus, updateProviderMemberProfile, type ProviderTeamMember, type ApiError } from "@/lib/provider-api";
import { useProviderAuthz } from "@/components/auth/ProviderAuthorizationProvider";
import { capabilityLabel, providerCapabilityGroups, providerCapabilityPresets } from "@/lib/providerCapabilitiesCatalog";
import { resetTeamMemberMfa, verifyProviderStepUp } from "@/lib/provider-mfa-settings";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";

type Member = ProviderTeamMember;

type MeInfo = {
  id: string;
  step_up_requires_totp?: boolean;
};

export default function ProviderTeamPage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const { user, isRoot, has, hasExplicit, refreshAuthz } = useProviderAuthz();
  const [team, setTeam] = useState<Member[]>([]);
  const [me, setMe] = useState<MeInfo | null>(null);
  const [canManageTeam, setCanManageTeam] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedCaps, setExpandedCaps] = useState<Record<string, boolean>>({});

  const [resetTarget, setResetTarget] = useState<Member | null>(null);
  const [stepUpPassword, setStepUpPassword] = useState("");
  const [stepUpCode, setStepUpCode] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState("");
  const [filter, setFilter] = useState<"ACTIVE" | "DISABLED" | "ALL">("ACTIVE");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<"create" | "capabilities" | "profile" | "status" | "password" | null>(null);
  const [target, setTarget] = useState<Member | null>(null);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [customPassword, setCustomPassword] = useState("");
  const [useCustomPassword, setUseCustomPassword] = useState(false);
  const [oneTimePassword, setOneTimePassword] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await listProviderTeam();
      setTeam(body.data);
      setMe(user ? { id: user.id, step_up_requires_totp: user.step_up_requires_totp } : null);
      setCanManageTeam(has("provider.team.manage"));
    } catch {
      setError(
        ar
          ? "تعذر تحميل فريق مشرفي المنصة."
          : "Unable to load platform administration team.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar, user, has]);

  useEffect(() => {
    void load();
  }, [load]);

  function openResetModal(member: Member) {
    setResetTarget(member);
    setStepUpPassword("");
    setStepUpCode("");
    setResetError("");
  }

  async function confirmResetMfa(event: React.FormEvent) {
    event.preventDefault();
    if (!resetTarget || resetBusy) return;
    setResetBusy(true);
    setResetError("");
    try {
      await verifyProviderStepUp(stepUpPassword, stepUpCode);
      await resetTeamMemberMfa(resetTarget.id);
      toast.success(
        ar
          ? `تم تصفير المصادقة الثنائية وإنهاء جلسات ${resetTarget.email} بنجاح.`
          : `MFA reset and active sessions revoked for ${resetTarget.email}.`,
      );
      setResetTarget(null);
      setStepUpPassword("");
      setStepUpCode("");
      await load();
    } catch (caught) {
      const apiErr = caught as Partial<ApiError>;
      const msg =
        apiErr.message ||
        (ar ? "تعذر تنفيذ إعادة تعيين المصادقة الثنائية." : "Unable to reset team member MFA.");
      setResetError(msg);
      toast.error(msg);
    } finally {
      setResetBusy(false);
    }
  }

  const activeCount = team.filter((m) => m.status === "ACTIVE").length;
  const mfaCount = team.filter((m) => m.mfa_enrolled).length;
  const disabledCount = team.filter((m) => m.status === "DISABLED").length;
  const rootCount = team.filter((m) => m.is_root).length;
  const toggleExpandedCaps = (memberId: string) =>
    setExpandedCaps((prev) => ({ ...prev, [memberId]: !prev[memberId] }));
  const filteredTeam = team.filter((m) => (filter === "ALL" || m.status === filter) && `${m.display_name ?? ""} ${m.email}`.toLowerCase().includes(search.toLowerCase()));
  const canMutate = (member: Member) => canManageTeam && (isRoot || !member.is_root);
  const canGrant = (key: string) => isRoot || (key !== "provider.root" && hasExplicit(key));
  function openAction(next: NonNullable<typeof action>, member: Member | null = null) {
    setAction(next); setTarget(member); setEmail(""); setDisplayName(member?.display_name ?? "");
    setSelected(member?.capabilities.map((cap) => cap.key) ?? []); setCustomPassword(""); setUseCustomPassword(false);
    setStepUpPassword(""); setStepUpCode(""); setOneTimePassword(null); setActionError("");
  }
  async function ensureStepUp() {
    if (stepUpPassword) { await verifyProviderStepUp(stepUpPassword, stepUpCode); await refreshAuthz(); }
    else if (!user?.step_up_valid) throw new Error(ar ? "أدخل كلمة مرورك الحالية ورمز التحقق عند الحاجة." : "Enter your current password and verification code if required.");
  }
  async function submitAction(event: React.FormEvent) {
    event.preventDefault(); if (!action || busy) return; setBusy(true); setActionError("");
    try {
      if (action === "create") {
        if (useCustomPassword && customPassword.length < 12) throw new Error(ar ? "كلمة المرور 12 حرفًا على الأقل." : "Password must have at least 12 characters.");
        await ensureStepUp();
        const result = await createProviderMember({ email: email.trim(), display_name: displayName.trim() || undefined });
        let secret = result.data.temporary_password;
        try {
          if (useCustomPassword) { await resetProviderMemberPassword(result.data.id, { new_password: customPassword }); secret = customPassword; }
          for (const key of selected) await grantProviderCapability(result.data.id, key);
        } catch (caught) { await load(); setOneTimePassword(secret); throw new Error(`${ar ? "أُنشئ الحساب لكن تعذر إكمال الإعداد. " : "Account created but setup was incomplete. "}${formatProviderError(caught, ar ? "ar" : "en")}`); }
        setOneTimePassword(secret); await load(); toast.success(ar ? "تم إنشاء المشرف." : "Administrator created."); return;
      }
      if (!target) return;
      if (action === "profile") await updateProviderMemberProfile(target.id, { display_name: displayName.trim() });
      if (action === "status") { await ensureStepUp(); await setProviderMemberStatus(target.id, target.status === "ACTIVE" ? "DISABLED" : "ACTIVE"); }
      if (action === "password") { if (useCustomPassword && customPassword.length < 12) throw new Error(ar ? "كلمة المرور 12 حرفًا على الأقل." : "Password must have at least 12 characters."); await ensureStepUp(); const result = await resetProviderMemberPassword(target.id, useCustomPassword ? { new_password: customPassword } : {}); setOneTimePassword(result.data.temporary_password ?? (useCustomPassword ? customPassword : null)); await load(); toast.success(ar ? "تمت إعادة تعيين كلمة المرور." : "Password reset."); return; }
      await load(); setAction(null); toast.success(ar ? "تم حفظ التغيير." : "Change saved.");
    } catch (caught) { setActionError(caught instanceof Error ? caught.message : formatProviderError(caught, ar ? "ar" : "en", { ar: "تعذر تنفيذ العملية.", en: "Unable to complete the action." })); } finally { setBusy(false); }
  }
  async function toggleCapability(key: string) {
    if (!target || busy) return; setBusy(true); setActionError("");
    try { await ensureStepUp(); if (selected.includes(key)) await revokeProviderCapability(target.id, key); else await grantProviderCapability(target.id, key); setSelected(old => old.includes(key) ? old.filter(k => k !== key) : [...old, key]); await load(); toast.success(ar ? "تم تحديث الصلاحية." : "Capability updated."); }
    catch (caught) { setActionError(formatProviderError(caught, ar ? "ar" : "en")); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<Users className="h-5 w-5" />}
        title={ar ? "مشرفو المنصة والصلاحيات" : "Platform Administrators"}
        subtitle={
          ar
            ? "عرض حسابات فريق إدارة المنصة، حالة المصادقة الثنائية، واستعادة الوصول في حالات فقدان جهاز المصادقة."
            : "Review platform administrator accounts, MFA enrollment posture, capabilities, and lockout MFA resets."
        }
        actions={
          <div className="flex gap-2">{canManageTeam && <button type="button" className="btn-primary" onClick={() => openAction("create")}><Plus className="h-4 w-4" />{ar ? "إضافة مشرف" : "Add Admin"}</button>}<button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="btn-outline"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>{ar ? "تحديث" : "Refresh"}</span>
          </button></div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {!loading && team.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 items-stretch gap-4">
          <StatCard
            label={ar ? "إجمالي المشرفين" : "Total Admins"}
            value={formatNumber(team.length, locale, { isolate: false })}
            tone="primary"
            icon={<Users className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "الحسابات النشطة" : "Active Accounts"}
            value={formatNumber(activeCount, locale, { isolate: false })}
            tone="emerald"
            icon={<ShieldCheck className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "مفعّلو المصادقة الثنائية" : "MFA Enrolled"}
            value={formatNumber(mfaCount, locale, { isolate: false })}
            tone="blue"
            icon={<KeyRound className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "الحسابات المعطّلة" : "Disabled Accounts"}
            value={formatNumber(disabledCount, locale, { isolate: false })}
            tone="slate"
            icon={<ShieldOff className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "المشرفون الجذريون" : "Root Admins"}
            value={formatNumber(rootCount, locale, { isolate: false })}
            tone="amber"
            icon={<Crown className="h-5 w-5" />}
          />
        </div>
      )}

      <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/90 p-1">
          {(["ACTIVE", "DISABLED", "ALL"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                filter === value
                  ? "bg-[var(--primary)] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              {value === "ACTIVE"
                ? ar
                  ? "النشطون"
                  : "Active"
                : value === "DISABLED"
                  ? ar
                    ? "المعطّلون"
                    : "Disabled"
                  : ar
                    ? "الكل"
                    : "All"}
            </button>
          ))}
        </div>
        <input
          className="input h-9 max-w-xs"
          aria-label={ar ? "بحث عن مشرف" : "Search administrators"}
          placeholder={ar ? "ابحث بالاسم أو البريد" : "Search name or email"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredTeam.length === 0 ? (
          <EmptyState title={ar ? "لا يوجد مشرفون للعرض" : "No administrators found"} />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "المشرف" : "Administrator"}</th>
                <th>{ar ? "الحالة" : "Status"}</th>
                <th>
                  {ar ? (
                    <>
                      المصادقة الثنائية <bdi dir="ltr">MFA</bdi>
                    </>
                  ) : (
                    "MFA Status"
                  )}
                </th>
                <th>{ar ? "الصلاحيات المسندة" : "Capabilities"}</th>
                {canManageTeam && <th>{ar ? "الإجراءات" : "Actions"}</th>}
              </tr>
            </thead>
            <tbody>
              {filteredTeam.map((member) => {
                const isSelf = me !== null && member.id === me.id;
                const isExpanded = Boolean(expandedCaps[member.id]);
                const visibleCaps = isExpanded
                  ? member.capabilities
                  : member.capabilities.slice(0, 3);
                const extraCount = member.capabilities.length - 3;
                const hiddenTooltip = member.capabilities
                  .slice(3)
                  .map((cap) => capabilityLabel(cap.key, locale))
                  .join(" · ");

                return (
                  <tr key={member.id}>
                    <td className="text-start">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <span>{member.display_name || member.email.split("@")[0]}</span>
                        {member.is_root && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                            <Crown className="h-3 w-3 shrink-0" />
                            {ar ? "مدير جذري" : "Root"}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <bdi dir="ltr" className="font-mono">
                          {member.email}
                        </bdi>
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={member.status} dot />
                    </td>
                    <td>
                      <StatusBadge
                        variant={member.mfa_enrolled ? "success" : "neutral"}
                        label={
                          member.mfa_enrolled
                            ? ar
                              ? "مفعّلة"
                              : "Enrolled"
                            : ar
                              ? "غير مفعّلة"
                              : "Not Enrolled"
                        }
                        dot
                      />
                    </td>
                    <td className="whitespace-normal max-w-md">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {member.capabilities.length === 0 ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <>
                            {visibleCaps.map((cap) => (
                              <StatusBadge
                                key={cap.key}
                                variant="info"
                                label={capabilityLabel(cap.key, locale)}
                              />
                            ))}
                            {extraCount > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleExpandedCaps(member.id)}
                                title={isExpanded ? undefined : hiddenTooltip}
                                aria-expanded={isExpanded}
                                aria-label={
                                  isExpanded
                                    ? ar
                                      ? "إخفاء الصلاحيات الإضافية"
                                      : "Collapse capabilities"
                                    : ar
                                      ? `عرض ${extraCount} صلاحيات إضافية`
                                      : `Show ${extraCount} more capabilities`
                                }
                                className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 transition-colors cursor-pointer"
                              >
                                {isExpanded ? (
                                  ar ? (
                                    "إخفاء"
                                  ) : (
                                    "Show less"
                                  )
                                ) : (
                                  <bdi dir="ltr">+{extraCount}</bdi>
                                )}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                    {canManageTeam && (
                      <td>
                        {member.must_change_password && (
                          <div className="mb-1.5 text-xs font-medium text-amber-700">
                            {ar ? "بانتظار تغيير كلمة المرور" : "Password change pending"}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canMutate(member) && (
                            <>
                              <button
                                type="button"
                                className="btn-outline btn-sm"
                                onClick={() => openAction("profile", member)}
                              >
                                {ar ? "تعديل" : "Edit"}
                              </button>
                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => openAction("capabilities", member)}
                                  >
                                    {ar ? "الصلاحيات" : "Capabilities"}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => openAction("status", member)}
                                  >
                                    {member.status === "ACTIVE"
                                      ? ar
                                        ? "إيقاف"
                                        : "Disable"
                                      : ar
                                        ? "تفعيل"
                                        : "Enable"}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => openAction("password", member)}
                                  >
                                    {ar ? "كلمة المرور" : "Password"}
                                  </button>
                                </>
                              )}
                            </>
                          )}
                          {!isSelf && canMutate(member) && member.mfa_enrolled && (
                            <button
                              type="button"
                              onClick={() => openResetModal(member)}
                              className="btn-outline btn-sm text-red-700 border-red-200 hover:bg-red-50"
                            >
                              <ShieldOff className="h-3.5 w-3.5" />
                              <span>{ar ? "تصفير 2FA" : "Reset 2FA"}</span>
                            </button>
                          )}
                          {isSelf && (
                            <span className="text-xs font-medium text-slate-400">
                              {ar ? "حسابك" : "You"}
                            </span>
                          )}
                          {!canMutate(member) && !isSelf && (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {action && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 text-start shadow-2xl dark:bg-slate-900"><div className="flex justify-between"><h2 className="text-lg font-bold">{action === "create" ? (ar ? "إضافة مشرف جديد" : "Create Administrator") : action === "capabilities" ? (ar ? "إدارة الصلاحيات" : "Manage Capabilities") : action === "profile" ? (ar ? "تعديل الاسم" : "Edit Display Name") : action === "status" ? (ar ? "تغيير حالة الحساب" : "Change Account Status") : (ar ? "إعادة تعيين كلمة المرور" : "Reset Password")}</h2><button type="button" disabled={busy} onClick={() => setAction(null)} aria-label={ar ? "إغلاق" : "Close"}><X className="h-5 w-5" /></button></div>
      {oneTimePassword ? <div className="mt-5 space-y-3"><p className="text-sm text-amber-700">{ar ? "هذه كلمة مرور مؤقتة تظهر مرة واحدة. انسخها وأرسلها للمشرف بأمان. سيُطلب منه تغييرها عند الدخول وتبقى 2FA سليمة." : "This one-time password appears only now. Copy and share it securely. The admin must change it on sign in; 2FA remains intact."}</p><div className="flex items-center gap-2 rounded-xl bg-amber-50 p-4"><code className="flex-1 break-all" dir="ltr">{oneTimePassword}</code><button className="btn-outline" onClick={() => void navigator.clipboard.writeText(oneTimePassword)}><Copy className="h-4 w-4" />{ar ? "نسخ" : "Copy"}</button></div>{actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}<button className="btn-primary" onClick={() => setAction(null)}>{ar ? "تم" : "Done"}</button></div> : action === "capabilities" ? <div className="mt-5 space-y-4">{!user?.step_up_valid && <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="mb-2 text-xs text-slate-500">{ar ? "تحقق معزز قبل تعديل الصلاحيات" : "Security step-up before changing capabilities"}</p><input className="input mb-2 w-full" type="password" placeholder={ar ? "كلمة مرورك الحالية" : "Your current password"} value={stepUpPassword} onChange={e => setStepUpPassword(e.target.value)} />{me?.step_up_requires_totp && <input className="input w-full" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder={ar ? "رمز 2FA" : "2FA code"} value={stepUpCode} onChange={e => setStepUpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />}</div>}{providerCapabilityGroups.map(group => <div key={group.en} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><h3 className="font-semibold">{ar ? group.ar : group.en}</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{group.capabilities.map(cap => <button key={cap.key} type="button" disabled={busy || (!selected.includes(cap.key) && !canGrant(cap.key))} onClick={() => void toggleCapability(cap.key)} className={`rounded-lg border p-3 text-start disabled:opacity-45 ${selected.includes(cap.key) ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950" : "border-slate-200 dark:border-slate-700"}`}><span className="font-medium">{selected.includes(cap.key) ? "✓ " : "+ "}{ar ? cap.ar : cap.en}</span>{cap.key === "provider.root" && <span className="ms-1 text-xs text-red-700">{ar ? "صلاحية عالية الحساسية" : "High privilege"}</span>}<span className="block text-xs text-slate-500">{ar ? cap.descriptionAr : cap.descriptionEn}</span></button>)}</div></div>)}{actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}</div> : <form onSubmit={e => void submitAction(e)} className="mt-5 space-y-4">{action === "create" && <label className="block text-sm">{ar ? "البريد الإلكتروني" : "Email"}<input required type="email" className="input mt-1 w-full" value={email} onChange={e => setEmail(e.target.value)} /></label>}{(action === "create" || action === "profile") && <label className="block text-sm">{ar ? "الاسم المعروض" : "Display name"}<input className="input mt-1 w-full" value={displayName} onChange={e => setDisplayName(e.target.value)} /></label>}{action === "create" && <div><h3 className="text-sm font-semibold">{ar ? "صلاحيات أولية اختيارية" : "Optional initial capabilities"}</h3><div className="mt-2 flex flex-wrap gap-2">{providerCapabilityPresets.map(preset => <button key={preset.en} className="btn-outline btn-sm" type="button" onClick={() => setSelected(preset.keys.filter(canGrant))}>{ar ? preset.ar : preset.en}</button>)}</div><div className="mt-3 grid gap-2 sm:grid-cols-2">{providerCapabilityGroups.flatMap(group => group.capabilities).filter(cap => canGrant(cap.key)).map(cap => <label key={cap.key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(cap.key)} onChange={e => setSelected(old => e.target.checked ? [...old, cap.key] : old.filter(key => key !== cap.key))} />{ar ? cap.ar : cap.en}</label>)}</div></div>}{(action === "create" || action === "password") && <><label className="flex gap-2 text-sm"><input type="checkbox" checked={useCustomPassword} onChange={e => setUseCustomPassword(e.target.checked)} />{ar ? "تحديد كلمة مرور يدويًا" : "Set custom password"}</label>{useCustomPassword && <input type="password" required minLength={12} className="input w-full" placeholder={ar ? "12 حرفًا على الأقل" : "At least 12 characters"} value={customPassword} onChange={e => setCustomPassword(e.target.value)} />}</>}{action === "status" && <p className="text-sm text-slate-600">{target?.status === "ACTIVE" ? (ar ? "سيُعطل الحساب وتنتهي جلساته النشطة فورًا." : "The account will be disabled and active sessions revoked immediately.") : (ar ? "سيُعاد تفعيل الحساب." : "The account will be enabled.")}</p>}{["create", "status", "password"].includes(action) && <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="mb-2 text-xs text-slate-500">{ar ? "التحقق المعزز عند الحاجة" : "Security step-up when required"}</p><input type="password" className="input mb-2 w-full" placeholder={ar ? "كلمة مرورك الحالية" : "Your current password"} value={stepUpPassword} onChange={e => setStepUpPassword(e.target.value)} />{me?.step_up_requires_totp && <input className="input w-full" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder={ar ? "رمز 2FA" : "2FA code"} value={stepUpCode} onChange={e => setStepUpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />}</div>}{actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}<div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setAction(null)}>{ar ? "إلغاء" : "Cancel"}</button><button type="submit" disabled={busy} className="btn-primary">{busy ? (ar ? "جارٍ الحفظ" : "Saving") : (ar ? "تأكيد" : "Confirm")}</button></div></form>}</div></div>}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 text-start"
          dir={ar ? "rtl" : "ltr"}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldOff className="h-4 w-4 text-red-600" />
                <span>{ar ? "إعادة تعيين المصادقة الثنائية لمشرف" : "Reset Teammate 2FA"}</span>
              </div>
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void confirmResetMfa(e)} className="p-5 space-y-4">
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 leading-relaxed">
                {ar ? (
                  <>
                    سيتم مسح مفتاح المصادقة وجميع رموز الاسترداد للحساب{" "}
                    <span dir="ltr" className="font-mono font-bold">
                      {resetTarget.email}
                    </span>{" "}
                    وإنهاء جميع جلساته النشطة فوراً.
                  </>
                ) : (
                  <>
                    This will permanently wipe the TOTP secret and recovery codes for{" "}
                    <span dir="ltr" className="font-mono font-bold">
                      {resetTarget.email}
                    </span>{" "}
                    and revoke all active sessions immediately.
                  </>
                )}
              </div>

              {resetError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                  {resetError}
                </div>
              )}

              <FormField label={ar ? "كلمة مرور حسابك الحالي" : "Your Current Password"} htmlFor="reset-stepup-pass" required>
                <input
                  id="reset-stepup-pass"
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  required
                  className="input"
                  value={stepUpPassword}
                  onChange={(e) => setStepUpPassword(e.target.value)}
                />
              </FormField>

              {me?.step_up_requires_totp !== false && (
                <FormField label={ar ? "رمز التطبيق الخاص بك (6 أرقام)" : "Your 6-Digit Authenticator Code"} htmlFor="reset-stepup-code" required>
                  <input
                    id="reset-stepup-code"
                    dir="ltr"
                    className="input font-mono tracking-widest"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    required
                    value={stepUpCode}
                    onChange={(e) => setStepUpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </FormField>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={resetBusy}
                  onClick={() => setResetTarget(null)}
                  className="btn-outline"
                >
                  {ar ? "إلغاء" : "Cancel"}
                </button>
                <button type="submit" disabled={resetBusy} className="btn-danger">
                  <ShieldOff className="h-4 w-4" />
                  <span>
                    {resetBusy
                      ? ar
                        ? "جارٍ التصفير..."
                        : "Resetting..."
                      : ar
                        ? "تأكيد تصفير 2FA"
                        : "Confirm Reset 2FA"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
