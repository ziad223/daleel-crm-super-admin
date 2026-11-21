"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  checkProviderSetup, createProviderSetup, ProviderSetupError,
  type ProviderSetupFailure,
} from "@/lib/provider-setup";

type SetupState = "checking" | "available" | "created" | ProviderSetupFailure;

const messages: Record<ProviderSetupFailure, string> = {
  closed: "Platform setup is closed or is not available for this installation. Contact the operator if you need access.",
  csrf: "The request verification expired. Check availability again or submit the form again to obtain fresh verification.",
  invalid: "Check the email, bootstrap secret, and password requirements. Passwords must match.",
  retry: "Too many attempts. Wait before trying again.",
  unavailable: "The setup service is unavailable or its response could not be verified. If you submitted the form, creation may have completed. Try signing in or contact the operator before submitting again.",
};

function failureCode(error: unknown): ProviderSetupFailure {
  return error instanceof ProviderSetupError ? error.code : "unavailable";
}

export default function SetupPage() {
  const [state, setState] = useState<SetupState>("checking");
  const [error, setError] = useState<ProviderSetupFailure | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    checkProviderSetup().then(
      () => { if (!cancelled) setState("available"); },
      (reason: unknown) => { if (!cancelled) setState(failureCode(reason)); },
    );
    return () => { cancelled = true; };
  }, []);

  async function checkAvailability() {
    setState("checking"); setError(null);
    try {
      await checkProviderSetup();
      setState("available");
    } catch (reason) { setState(failureCode(reason)); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || state !== "available") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setError(null);
    try {
      await createProviderSetup({
        bootstrap_secret: String(fields.get("bootstrap_secret") ?? ""),
        email: String(fields.get("email") ?? ""),
        password: String(fields.get("password") ?? ""),
        password_confirmation: String(fields.get("password_confirmation") ?? ""),
      });
      form.reset();
      setState("created");
    } catch (reason) {
      const code = failureCode(reason);
      // An uncertain result must be checked by the operator, never retried automatically.
      if (code === "closed" || code === "unavailable") {
        form.reset();
        setState(code);
      } else setError(code);
    } finally { setBusy(false); }
  }

  const canCheckAgain = state === "csrf" || state === "invalid" || state === "retry" || state === "unavailable";

  return (
    <main lang="en" dir="ltr" className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="mb-2 text-2xl font-bold">Initial platform setup</h1>
        <p className="mb-6 text-sm text-slate-600">Operator-authorized setup for the first platform administrator only. This is not public registration.</p>
        {state === "checking" && <p role="status">Checking setup availability…</p>}
        {state === "created" && <p role="status" className="mb-4 rounded bg-emerald-50 p-3 text-emerald-800">Account created. Sign in with your new credentials and enroll two-factor authentication to access the platform. You are not signed in yet.</p>}
        {state !== "checking" && state !== "available" && state !== "created" && (
          <p role="alert" className="mb-4 rounded bg-slate-50 p-3 text-sm text-slate-700">{messages[state]}</p>
        )}
        {canCheckAgain && <button type="button" className="mb-4 w-full rounded border p-3" onClick={checkAvailability}>Check availability again</button>}
        {state === "available" && (
          <form onSubmit={submit} className="space-y-4" aria-busy={busy}>
            {error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{messages[error]}</p>}
            <label className="block text-sm">Bootstrap secret
              <input name="bootstrap_secret" type="password" required autoComplete="off" disabled={busy} spellCheck={false} autoCapitalize="none" className="mt-1 w-full rounded border p-3" />
            </label>
            <label className="block text-sm">Administrator email
              <input name="email" type="email" required maxLength={254} autoComplete="username" disabled={busy} autoCapitalize="none" className="mt-1 w-full rounded border p-3" />
            </label>
            <label className="block text-sm">Password
              <input name="password" type="password" required minLength={14} autoComplete="new-password" disabled={busy} aria-describedby="password-requirements" className="mt-1 w-full rounded border p-3" />
            </label>
            <p id="password-requirements" className="text-xs text-slate-600">Use at least 14 characters, with uppercase and lowercase letters, a number, and a symbol. Maximum 72 UTF-8 bytes; non-ASCII characters may use multiple bytes.</p>
            <label className="block text-sm">Confirm password
              <input name="password_confirmation" type="password" required minLength={14} autoComplete="new-password" disabled={busy} className="mt-1 w-full rounded border p-3" />
            </label>
            <p className="text-xs text-slate-600">Creation is submitted once per click. If the result is uncertain, check with the operator before trying again.</p>
            <button disabled={busy} className="w-full rounded bg-slate-900 p-3 text-white disabled:opacity-50">{busy ? "Creating account…" : "Create first administrator"}</button>
          </form>
        )}
        <Link href="/login" className="mt-6 block text-center text-sm text-slate-700 underline">Back to sign in</Link>
      </div>
    </main>
  );
}
