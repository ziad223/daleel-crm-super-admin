"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { changeMyProviderPassword, formatProviderError, getProviderAuthorization, getProviderMe, type ProviderMe } from "@/lib/provider-api";

type ContextValue = { loading: boolean; user: ProviderMe | null; isRoot: boolean; has: (cap: string) => boolean; hasAny: (caps: string[]) => boolean; hasExplicit: (cap: string) => boolean; refreshAuthz: () => Promise<void> };
const Context = createContext<ContextValue | null>(null);
export function useProviderAuthz(): ContextValue { const value = useContext(Context); if (!value) throw new Error("ProviderAuthorizationProvider is missing"); return value; }

export function ProviderAuthorizationProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ProviderMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [relogin, setRelogin] = useState(false);
  const router = useRouter();
  const { locale } = useLanguage();
  const ar = locale === "ar";
  const refreshAuthz = useCallback(async () => {
    setLoading(true);
    try {
      const me = await getProviderMe();
      const capabilities = Array.isArray(me.data.capabilities) ? me.data.capabilities : (await getProviderAuthorization()).data.capabilities;
      setUser({ ...me.data, capabilities });
    } catch { setUser(null); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void refreshAuthz(); }, [refreshAuthz]);
  const value = useMemo<ContextValue>(() => ({ loading, user, isRoot: Boolean(user?.is_root || user?.capabilities?.includes("provider.root")), has: (cap) => Boolean(user?.is_root || user?.capabilities?.includes("provider.root") || user?.capabilities?.includes(cap)), hasAny: (caps) => Boolean(user?.is_root || user?.capabilities?.includes("provider.root") || caps.some(cap => user?.capabilities?.includes(cap))), hasExplicit: (cap) => Boolean(user?.capabilities?.includes(cap)), refreshAuthz }), [loading, user, refreshAuthz]);
  async function changePassword(event: FormEvent) {
    event.preventDefault();
    if (next.length < 12 || next !== confirm || next === current) { setError(ar ? "تحقق من كلمة المرور الجديدة وتأكيدها (12 حرفًا على الأقل)." : "Check the new password and confirmation (at least 12 characters)."); return; }
    setBusy(true); setError("");
    try {
      const result = await changeMyProviderPassword({ current_password: current, new_password: next, new_password_confirmation: confirm });
      setCurrent(""); setNext(""); setConfirm("");
      if (result.data.relogin_required) { setRelogin(true); setUser(null); window.setTimeout(() => router.replace("/login"), 1200); }
      else await refreshAuthz();
    } catch (caught) { setError(formatProviderError(caught, locale)); } finally { setBusy(false); }
  }
  return <Context.Provider value={value}>
    {user?.must_change_password || relogin ? <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl text-start dark:bg-slate-900 dark:text-white">
        <h1 className="text-xl font-bold">{ar ? "تغيير كلمة المرور مطلوب" : "Password change required"}</h1>
        {relogin ? <p className="mt-4 text-emerald-600">{ar ? "تم تحديث كلمة المرور بنجاح — جارٍ تحويلك لتسجيل الدخول..." : "Password updated. Redirecting to sign in..."}</p> : <form onSubmit={changePassword} className="mt-5 space-y-4">
          <p className="text-sm text-slate-500">{ar ? "عيّن كلمة مرور جديدة للمتابعة. ستحتاج إلى تسجيل الدخول مجددًا." : "Set a new password to continue. You will need to sign in again."}</p>
          <label className="block text-sm">{ar ? "كلمة المرور المؤقتة" : "Current temporary password"}<input className="input mt-1 w-full" type="password" value={current} onChange={e => setCurrent(e.target.value)} required /></label>
          <label className="block text-sm">{ar ? "كلمة المرور الجديدة" : "New password"}<input className="input mt-1 w-full" type="password" minLength={12} value={next} onChange={e => setNext(e.target.value)} required /></label>
          <label className="block text-sm">{ar ? "تأكيد كلمة المرور" : "Confirm password"}<input className="input mt-1 w-full" type="password" minLength={12} value={confirm} onChange={e => setConfirm(e.target.value)} required /></label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button disabled={busy} className="btn-primary w-full" type="submit">{ar ? "حفظ وتسجيل الدخول مجددًا" : "Save and sign in again"}</button>
        </form>}
      </div>
    </div> : children}
  </Context.Provider>;
}
