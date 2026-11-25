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
import { providerGet, providerSend } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

type ProviderMe = {
  id: string;
  email: string;
  status: string;
  mfa_enrolled: boolean;
  mfa_policy?: string;
  step_up_requires_totp?: boolean;
  authenticated_at: string;
  absolute_expires_at: string;
  step_up_valid: boolean;
  step_up_expires_at: string | null;
  authorization_version: number;
};

export default function ProfilePage() {
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const router = useRouter();

  const [me, setMe] = useState<ProviderMe | null>(null);
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meRes, authRes] = await Promise.all([
        providerGet<{ data: ProviderMe }>("/api/v1/super/auth/me"),
        providerGet<{ data: { capabilities?: string[] } }>("/api/v1/super/auth/authorization"),
      ]);
      setMe(meRes.data);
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

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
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
              <Link href="/dashboard/security" className="btn-primary">
                <Shield className="h-4 w-4" />
                <span>{ar ? "سياسة الأمان و MFA" : "Security & MFA Policy"}</span>
              </Link>
            </>
          }
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="stat-card h-28 animate-pulse" />
          ))}
        </div>
      ) : (
        me && (
          <>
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
                <span className="text-xs font-mono text-slate-400">
                  v{me.authorization_version}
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
                      label={cap}
                      className="font-mono text-xs px-3 py-1"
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
          </>
        )
      )}
    </section>
  );
}
