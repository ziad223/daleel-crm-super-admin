import { providerGet, providerSend } from "@/lib/provider-api";

export type ProviderMfaStatus = "NOT_ENROLLED" | "ENROLLED";
export type MfaPolicyMode = "disabled" | "optional" | "required";

export type ProviderMfaPolicySettings = {
  provider_mfa_policy: MfaPolicyMode;
  stored_provider_mfa_policy: MfaPolicyMode;
  default_tenant_mfa_policy: MfaPolicyMode;
  env_override: MfaPolicyMode | null;
  is_env_overridden: boolean;
  updated_by_provider_user_id: string | null;
  updated_at: string | null;
};

export type ProviderMfaAccountStatus = {
  state: ProviderMfaStatus;
  enrolled_at: string | null;
  recovery_codes_remaining: number;
  mfa_policy: MfaPolicyMode;
  step_up_requires_totp: boolean;
  can_disable: boolean;
  can_rotate: boolean;
};

export class ProviderMfaSettingsError extends Error {
  constructor(
    public readonly code: "unauthorized" | "csrf" | "invalid" | "retry" | "unavailable",
    public readonly safeCode?: string,
  ) {
    super("Provider security settings could not be completed.");
  }
}

export function formatBase32Secret(secret: string): string {
  const clean = secret.replace(/\s+/g, "").toUpperCase();
  if (!clean) return "";
  return clean.match(/.{1,4}/g)?.join(" ") ?? clean;
}

function token(): string | null {
  const part = document.cookie.split(/;\s*/).find((item) => item.startsWith("XSRF-TOKEN="));
  if (!part) return null;
  try {
    return decodeURIComponent(part.slice("XSRF-TOKEN=".length));
  } catch {
    return null;
  }
}

function errorFor(status: number, safeCode?: string): ProviderMfaSettingsError {
  if (status === 401 || status === 403) return new ProviderMfaSettingsError("unauthorized", safeCode);
  if (status === 419) return new ProviderMfaSettingsError("csrf", safeCode);
  if (status === 422) return new ProviderMfaSettingsError("invalid", safeCode);
  if (status === 429) return new ProviderMfaSettingsError("retry", safeCode);
  return new ProviderMfaSettingsError("unavailable", safeCode);
}

async function extractSafeCode(response: Response): Promise<string | undefined> {
  try {
    const json = (await response.json()) as { error?: { code?: unknown } };
    return typeof json?.error?.code === "string" ? json.error.code : undefined;
  } catch {
    return undefined;
  }
}

async function request(
  path: string,
  method: "GET" | "POST",
  body?: Record<string, string>,
): Promise<Record<string, unknown>> {
  let headers: Record<string, string> = { Accept: "application/json" };
  if (method === "POST") {
    const csrf = await fetch("/api/sanctum/csrf-cookie", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!csrf.ok) throw errorFor(csrf.status);
    const value = token();
    if (!value) throw new ProviderMfaSettingsError("csrf");
    headers = { ...headers, "Content-Type": "application/json", "X-XSRF-TOKEN": value };
  }
  let response: Response;
  try {
    response = await fetch(`/api/v1/super/auth/mfa/settings${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ProviderMfaSettingsError("unavailable");
  }
  if (!response.ok) {
    const safeCode = await extractSafeCode(response);
    throw errorFor(response.status, safeCode);
  }
  try {
    const json: unknown = await response.json();
    if (
      typeof json !== "object" ||
      json === null ||
      !("data" in json) ||
      typeof json.data !== "object" ||
      json.data === null ||
      Array.isArray(json.data)
    ) {
      throw new Error("Malformed envelope");
    }
    return json.data as Record<string, unknown>;
  } catch {
    throw new ProviderMfaSettingsError("unavailable");
  }
}

function normalizeMode(value: unknown, fallback: MfaPolicyMode): MfaPolicyMode {
  return value === "disabled" || value === "optional" || value === "required"
    ? value
    : fallback;
}

function isValidTotpOrRecovery(code: string): boolean {
  const clean = code.trim();
  return /^\d{6}$/.test(clean) || /^[A-Fa-f0-9]{32}$/.test(clean);
}

export async function getProviderMfaAccountStatus(): Promise<ProviderMfaAccountStatus> {
  const data = await request("", "GET");
  if (data.state !== "NOT_ENROLLED" && data.state !== "ENROLLED") {
    throw new ProviderMfaSettingsError("unavailable");
  }
  const enrolled = data.state === "ENROLLED";
  const mfaPolicy = normalizeMode(data.mfa_policy, "required");
  const stepUpRequiresTotp =
    typeof data.step_up_requires_totp === "boolean"
      ? data.step_up_requires_totp
      : mfaPolicy === "required" || (mfaPolicy === "optional" && enrolled);

  return {
    state: data.state,
    enrolled_at: typeof data.enrolled_at === "string" ? data.enrolled_at : null,
    recovery_codes_remaining:
      typeof data.recovery_codes_remaining === "number" && Number.isFinite(data.recovery_codes_remaining)
        ? Math.max(0, Math.trunc(data.recovery_codes_remaining))
        : 0,
    mfa_policy: mfaPolicy,
    step_up_requires_totp: stepUpRequiresTotp,
    can_disable:
      typeof data.can_disable === "boolean"
        ? data.can_disable
        : enrolled && mfaPolicy !== "required",
    can_rotate: typeof data.can_rotate === "boolean" ? data.can_rotate : enrolled,
  };
}

export async function getProviderMfaStatus(): Promise<ProviderMfaStatus> {
  const status = await getProviderMfaAccountStatus();
  return status.state;
}

export async function startProviderMfaEnrollment(
  password: string,
): Promise<{ secret: string; otpauthUri: string }> {
  if (!password) throw new ProviderMfaSettingsError("invalid");
  const data = await request("/enroll/start", "POST", { password });
  if (
    typeof data.secret !== "string" ||
    typeof data.otpauth_uri !== "string" ||
    !data.otpauth_uri.startsWith("otpauth://totp/")
  ) {
    throw new ProviderMfaSettingsError("unavailable");
  }
  return { secret: data.secret, otpauthUri: data.otpauth_uri };
}

export async function confirmProviderMfaEnrollment(code: string): Promise<string[]> {
  if (!/^\d{6}$/.test(code)) throw new ProviderMfaSettingsError("invalid");
  const data = await request("/enroll/confirm", "POST", { code });
  if (
    data.state !== "REAUTHENTICATION_REQUIRED" ||
    !Array.isArray(data.recovery_codes) ||
    !data.recovery_codes.every((item) => typeof item === "string")
  ) {
    throw new ProviderMfaSettingsError("unavailable");
  }
  return data.recovery_codes as string[];
}

export async function disableProviderMfa(password: string, code: string): Promise<void> {
  if (!password || !isValidTotpOrRecovery(code)) {
    throw new ProviderMfaSettingsError("invalid");
  }
  const data = await request("/disable", "POST", { password, code: code.trim() });
  if (data.state !== "NOT_ENROLLED") {
    throw new ProviderMfaSettingsError("unavailable");
  }
}

export async function startProviderMfaRotate(
  password: string,
  code: string,
): Promise<{ secret: string; otpauthUri: string }> {
  if (!password || !isValidTotpOrRecovery(code)) {
    throw new ProviderMfaSettingsError("invalid");
  }
  const data = await request("/rotate/start", "POST", { password, code: code.trim() });
  if (
    typeof data.secret !== "string" ||
    typeof data.otpauth_uri !== "string" ||
    !data.otpauth_uri.startsWith("otpauth://totp/")
  ) {
    throw new ProviderMfaSettingsError("unavailable");
  }
  return { secret: data.secret, otpauthUri: data.otpauth_uri };
}

export async function confirmProviderMfaRotate(code: string): Promise<string[]> {
  if (!/^\d{6}$/.test(code.trim())) {
    throw new ProviderMfaSettingsError("invalid");
  }
  const data = await request("/rotate/confirm", "POST", { code: code.trim() });
  if (
    data.state !== "ENROLLED" ||
    !Array.isArray(data.recovery_codes) ||
    !data.recovery_codes.every((item) => typeof item === "string")
  ) {
    throw new ProviderMfaSettingsError("unavailable");
  }
  return data.recovery_codes as string[];
}

export async function regenerateProviderRecoveryCodes(
  password: string,
  code: string,
): Promise<string[]> {
  if (!password || !/^\d{6}$/.test(code.trim())) {
    throw new ProviderMfaSettingsError("invalid");
  }
  const data = await request("/recovery-codes/regenerate", "POST", {
    password,
    code: code.trim(),
  });
  if (
    !Array.isArray(data.recovery_codes) ||
    !data.recovery_codes.every((item) => typeof item === "string")
  ) {
    throw new ProviderMfaSettingsError("unavailable");
  }
  return data.recovery_codes as string[];
}

export async function verifyProviderStepUp(password: string, code: string): Promise<void> {
  await providerSend<{ data: { status: string } }>("/api/v1/super/auth/step-up", "POST", {
    password,
    code: code.trim(),
  });
}

export async function resetTeamMemberMfa(providerUserId: string): Promise<void> {
  await providerSend<{ data: { status: string } }>(
    `/api/v1/super/team/${encodeURIComponent(providerUserId)}/mfa/reset`,
    "POST",
    {},
  );
}

export async function getProviderMfaPolicy(): Promise<ProviderMfaPolicySettings> {
  const res = await providerGet<{ data: ProviderMfaPolicySettings }>(
    "/api/v1/provider/security/mfa-policy",
  );
  return res.data;
}

export async function updateProviderMfaPolicy(
  providerPolicy: MfaPolicyMode,
  defaultTenantPolicy: MfaPolicyMode,
): Promise<ProviderMfaPolicySettings> {
  const res = await providerSend<{ data: ProviderMfaPolicySettings }>(
    "/api/v1/provider/security/mfa-policy",
    "PUT",
    {
      provider_mfa_policy: providerPolicy,
      default_tenant_mfa_policy: defaultTenantPolicy,
    },
  );
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("daleel-mfa-policy-changed", { detail: res.data }));
  }
  return res.data;
}
