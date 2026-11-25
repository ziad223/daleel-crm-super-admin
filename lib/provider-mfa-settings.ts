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
  mfa_policy: MfaPolicyMode;
  step_up_requires_totp: boolean;
};

export class ProviderMfaSettingsError extends Error {
  constructor(public readonly code: "unauthorized" | "csrf" | "invalid" | "retry" | "unavailable") {
    super("Provider security settings could not be completed.");
  }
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

function errorFor(status: number): ProviderMfaSettingsError {
  if (status === 401 || status === 403) return new ProviderMfaSettingsError("unauthorized");
  if (status === 419) return new ProviderMfaSettingsError("csrf");
  if (status === 422) return new ProviderMfaSettingsError("invalid");
  if (status === 429) return new ProviderMfaSettingsError("retry");
  return new ProviderMfaSettingsError("unavailable");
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
  if (!response.ok) throw errorFor(response.status);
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

export async function getProviderMfaAccountStatus(): Promise<ProviderMfaAccountStatus> {
  const data = await request("", "GET");
  if (data.state !== "NOT_ENROLLED" && data.state !== "ENROLLED") {
    throw new ProviderMfaSettingsError("unavailable");
  }
  const mfaPolicy = normalizeMode(data.mfa_policy, "required");
  const stepUpRequiresTotp =
    typeof data.step_up_requires_totp === "boolean"
      ? data.step_up_requires_totp
      : mfaPolicy === "required" || (mfaPolicy === "optional" && data.state === "ENROLLED");

  return {
    state: data.state,
    mfa_policy: mfaPolicy,
    step_up_requires_totp: stepUpRequiresTotp,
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
