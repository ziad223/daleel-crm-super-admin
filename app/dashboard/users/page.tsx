"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, RefreshCw, AlertCircle, ShieldCheck, KeyRound, ShieldOff, X } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, type ApiError } from "@/lib/provider-api";
import { resetTeamMemberMfa, verifyProviderStepUp } from "@/lib/provider-mfa-settings";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";

type Member = {
  id: string;
  email: string;
  status: string;
  mfa_enrolled: boolean;
  capabilities: Array<{ key: string }>;
};

type MeInfo = {
  id: string;
  step_up_requires_totp?: boolean;
};

export default function ProviderTeamPage() {
  const ar = useLanguage().locale === "ar";
  const [team, setTeam] = useState<Member[]>([]);
  const [me, setMe] = useState<MeInfo | null>(null);
  const [canManageTeam, setCanManageTeam] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [resetTarget, setResetTarget] = useState<Member | null>(null);
  const [stepUpPassword, setStepUpPassword] = useState("");
  const [stepUpCode, setStepUpCode] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [body, meBody, authBody] = await Promise.all([
        providerGet<{ data: Member[] }>("/api/v1/super/team"),
        providerGet<{ data: MeInfo }>("/api/v1/super/auth/me").catch(() => null),
        providerGet<{ data: { capabilities?: string[] } }>("/api/v1/super/auth/authorization").catch(() => null),
      ]);
      setTeam(body.data);
      if (meBody?.data) setMe(meBody.data);
      const caps = authBody?.data?.capabilities ?? [];
      setCanManageTeam(caps.includes("provider.team.manage") || caps.includes("provider.root"));
    } catch {
      setError(
        ar
          ? "تعذر تحميل فريق مشرفي المنصة."
          : "Unable to load platform administration team.",
      );
    } finally {
      setLoading(false);
    }
  }, [ar]);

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
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="btn-outline"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>{ar ? "تحديث" : "Refresh"}</span>
          </button>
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label={ar ? "إجمالي المشرفين" : "Total Admins"}
            value={String(team.length)}
            tone="primary"
            icon={<Users className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "الحسابات النشطة" : "Active Accounts"}
            value={String(activeCount)}
            tone="emerald"
            icon={<ShieldCheck className="h-5 w-5" />}
          />
          <StatCard
            label={ar ? "مفعّلو المصادقة الثنائية" : "MFA Enrolled"}
            value={String(mfaCount)}
            tone="blue"
            icon={<KeyRound className="h-5 w-5" />}
          />
        </div>
      )}

      <div className="table-wrap overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : team.length === 0 ? (
          <EmptyState title={ar ? "لا يوجد مشرفون للعرض" : "No administrators found"} />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{ar ? "البريد الإلكتروني" : "Email Address"}</th>
                <th>{ar ? "الحالة" : "Status"}</th>
                <th>{ar ? "المصادقة الثنائية (MFA)" : "MFA Status"}</th>
                <th>{ar ? "الصلاحيات المسندة" : "Capabilities"}</th>
                {canManageTeam && <th>{ar ? "إجراءات الأمان" : "Security Actions"}</th>}
              </tr>
            </thead>
            <tbody>
              {team.map((member) => {
                const isSelf = me !== null && member.id === me.id;
                return (
                  <tr key={member.id}>
                    <td dir="ltr" className="font-mono text-xs font-bold text-slate-900">
                      {member.email}
                    </td>
                    <td>
                      <StatusBadge
                        status={member.status}
                        label={
                          member.status === "ACTIVE"
                            ? ar
                              ? "نشط"
                              : "Active"
                            : member.status
                        }
                        dot
                      />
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
                    <td className="whitespace-normal">
                      <div className="flex flex-wrap gap-1.5">
                        {member.capabilities.length === 0 ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          member.capabilities.map((cap) => (
                            <StatusBadge
                              key={cap.key}
                              variant="info"
                              label={cap.key}
                              className="font-mono"
                            />
                          ))
                        )}
                      </div>
                    </td>
                    {canManageTeam && (
                      <td>
                        {!isSelf && member.mfa_enrolled ? (
                          <button
                            type="button"
                            onClick={() => openResetModal(member)}
                            className="btn-outline btn-sm text-red-700 border-red-200 hover:bg-red-50"
                          >
                            <ShieldOff className="h-3.5 w-3.5" />
                            <span>{ar ? "تصفير 2FA" : "Reset 2FA"}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {isSelf ? (ar ? "حسابك" : "You") : "—"}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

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
