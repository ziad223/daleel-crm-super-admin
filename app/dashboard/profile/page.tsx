"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Shield,
  KeyRound,
  Clock,
  RefreshCw,
  LogOut,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { changeMyProviderPassword, formatProviderError, getProviderMe, getProviderAuthorization, providerSend, updateProviderMemberProfile, type ProviderMe } from "@/lib/provider-api";
import { useProviderAuthz } from "@/components/auth/ProviderAuthorizationProvider";
import { capabilityLabel } from "@/lib/providerCapabilitiesCatalog";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function ProfilePage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const router = useRouter();
  const { refreshAuthz, hasAny } = useProviderAuthz();
  const [editingName, setEditingName] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const [me, setMe] = useState<ProviderMe | null>(null);
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meRes, authRes] = await Promise.all([
        getProviderMe(),
        getProviderAuthorization(),
      ]);
      setMe(meRes.data);
      setDisplayName(meRes.data.display_name ?? "");
      setCapabilities(authRes.data.capabilities ?? []);
    } catch {
      setError(
        ar
          ? "تعذر تحميل بيانات الحساب الحالية. يرجى إعادة تسجيل الدخول."
          : "Unable to load your active Super Admin session details.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void load();
  }, [load]);

  async function signOut() {
    try {
      await providerSend("/api/v1/super/auth/logout", "POST", {});
    } catch {
      /* proceed to login page */
    }
    router.replace("/login");
  }
  async function saveName(event: React.FormEvent) {
    event.preventDefault(); if (!me) return; setSaving(true); setError("");
    try { await updateProviderMemberProfile(me.id, { display_name: displayName.trim() }); await load(); await refreshAuthz(); setEditingName(false); }
    catch (caught) { setError(formatProviderError(caught, locale)); } finally { setSaving(false); }
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (newPassword.length < 12 || newPassword !== confirmPassword || newPassword === currentPassword) { setError(ar ? "تحقق من كلمة المرور الجديدة وتأكيدها (12 حرفًا على الأقل)." : "Check the new password and confirmation (at least 12 characters)."); return; }
    setSaving(true);
    try { const result = await changeMyProviderPassword({ current_password: currentPassword, new_password: newPassword, new_password_confirmation: confirmPassword }); setCurrentPassword(""); setNewPassword(""); setConfirmPassword(""); if (result.data.relogin_required) { setNotice(ar ? "تم تغيير كلمة المرور. جارٍ تحويلك لتسجيل الدخول..." : "Password changed. Redirecting to sign in..."); window.setTimeout(() => router.replace("/login"), 1200); } else await refreshAuthz(); }
    catch (caught) { setError(formatProviderError(caught, locale)); } finally { setSaving(false); }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<User className="h-5 w-5" />}
        title={ar ? "ملف مشرف المنصة والجلسة" : "Administrator Profile & Session"}
        subtitle={
          ar
            ? "بيانات الهوية الفعلية المتصلة بالخادم، صلاحيات التحكم، وحالة الجلسة الأمنية الحالية."
            : "Live server-authenticated identity, active provider capabilities, and current session boundaries."
        }
        actions={
          <>
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="btn-outline"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span>{ar ? "تحديث" : "Refresh"}</span>
            </button>
            {hasAny(["security.manage", "provider.team.manage"]) && <Link href="/dashboard/security" className="btn-primary">
              <Shield className="h-4 w-4" />
              <span>{ar ? "سياسة الأمان و MFA" : "Security & MFA Policy"}</span>
            </Link>}
          </>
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
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">{notice}</div>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="stat-card h-28 animate-pulse" />
          ))}
        </div>
      ) : (
        me && (
          <>
            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm text-start dark:border-slate-700 dark:bg-slate-900"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-xs text-slate-500">{ar ? "الاسم المعروض" : "Display name"}</div><div className="text-lg font-bold">{me.display_name || me.email.split("@")[0]}</div></div><button className="btn-outline" onClick={() => setEditingName(!editingName)}>{ar ? "تعديل الاسم" : "Edit Display Name"}</button></div>{editingName && <form onSubmit={e => void saveName(e)} className="mt-4 flex flex-wrap gap-2"><input className="input flex-1" value={displayName} onChange={e => setDisplayName(e.target.value)} aria-label={ar ? "الاسم المعروض" : "Display name"} /><button disabled={saving} type="submit" className="btn-primary">{ar ? "حفظ" : "Save"}</button></form>}</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard
                label={ar ? "حالة الحساب" : "Account Status"}
                value={me.status === "ACTIVE" ? (ar ? "نشط" : "Active") : me.status}
                tone="emerald"
                icon={<CheckCircle2 className="h-5 w-5" />}
                badge={<StatusBadge status={me.status} dot />}
                subtitle={
                  <span dir="ltr" className="font-mono text-xs">
                    {me.email}
                  </span>
                }
              />

              <StatCard
                label={ar ? "المصادقة الثنائية للحساب" : "Account MFA Factor"}
                value={
                  me.mfa_enrolled
                    ? ar
                      ? "مفعّلة"
                      : "Enrolled"
                    : ar
                      ? "غير مفعّلة"
                      : "Not Enrolled"
                }
                tone={me.mfa_enrolled ? "primary" : "slate"}
                icon={<KeyRound className="h-5 w-5" />}
                badge={
                  <StatusBadge
                    variant={me.mfa_enrolled ? "success" : "neutral"}
                    label={me.mfa_policy ? me.mfa_policy.toUpperCase() : "MFA"}
                    dot
                  />
                }
                subtitle={
                  <Link
                    href="/dashboard/security/mfa"
                    className="font-semibold text-[var(--primary)] hover:underline"
                  >
                    {ar ? "إدارة تطبيق المصادقة ←" : "Manage authenticator setup →"}
                  </Link>
                }
              />

              <StatCard
                label={ar ? "صلاحية جلسة الإدارة" : "Session Expiry"}
                value={new Date(me.absolute_expires_at).toLocaleTimeString(
                  ar ? "ar-EG" : "en-US",
                  { hour: "2-digit", minute: "2-digit" },
                )}
                tone="amber"
                icon={<Clock className="h-5 w-5" />}
                badge={
                  <StatusBadge
                    variant={me.step_up_valid ? "success" : "neutral"}
                    label={
                      me.step_up_valid
                        ? ar
                          ? "تحقق معزز نشط"
                          : "Step-Up Active"
                        : ar
                          ? "جلسة قياسية"
                          : "Standard Session"
                    }
                  />
                }
                subtitle={new Date(me.absolute_expires_at).toLocaleDateString(
                  ar ? "ar-EG" : "en-US",
                )}
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-5 text-start">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {ar ? "الصلاحيات المسندة لحسابك" : "Assigned Provider Capabilities"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ar
                      ? "يتم التحقق من هذه الصلاحيات على مستوى قاعدة البيانات والخادم في كل طلب."
                      : "Enforced server-side and at the PostgreSQL authority layer on every request."}
                  </p>
                </div>
                <span
                  className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-mono font-semibold text-slate-600"
                  title={
                    ar
                      ? `إصدار تفويض الصلاحيات #${me.authorization_version}`
                      : `Authorization policy rev #${me.authorization_version}`
                  }
                >
                  v2.0.0
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {capabilities.length === 0 ? (
                  <span className="text-sm text-slate-500">
                    {ar ? "لا توجد صلاحيات إضافية مسندة." : "No capabilities assigned."}
                  </span>
                ) : (
                  capabilities.map((cap) => (
                    <StatusBadge
                      key={cap}
                      variant="info"
                      label={capabilityLabel(cap, locale)}
                      className="text-xs px-3 py-1"
                    />
                  ))
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <div className="text-xs text-slate-500">
                  {ar ? "بدأت الجلسة في: " : "Authenticated at: "}
                  <span dir="ltr" className="font-mono font-semibold text-slate-700">
                    {new Date(me.authenticated_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                  </span>
                </div>
                <button type="button" onClick={() => void signOut()} className="btn-danger">
                  <LogOut className="h-4 w-4" />
                  <span>{ar ? "تسجيل الخروج الآمن" : "Sign Out"}</span>
                </button>
              </div>
            </div>
            <form onSubmit={e => void changePassword(e)} className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4 text-start dark:border-slate-700 dark:bg-slate-900"><h2 className="text-base font-bold">{ar ? "تغيير كلمة المرور" : "Change Password"}</h2><p className="text-xs text-slate-500">{ar ? "بعد التغيير ستحتاج إلى تسجيل الدخول مجددًا." : "You will need to sign in again after changing your password."}</p><label className="block text-sm">{ar ? "كلمة المرور الحالية" : "Current password"}<input required type="password" className="input mt-1 w-full" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} /></label><label className="block text-sm">{ar ? "كلمة المرور الجديدة" : "New password"}<input required type="password" minLength={12} className="input mt-1 w-full" value={newPassword} onChange={e => setNewPassword(e.target.value)} /></label><label className="block text-sm">{ar ? "تأكيد كلمة المرور" : "Confirm password"}<input required type="password" minLength={12} className="input mt-1 w-full" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></label><button disabled={saving} type="submit" className="btn-primary">{ar ? "تغيير كلمة المرور" : "Change Password"}</button></form>
          </>
        )
      )}
    </section>
  );
}
