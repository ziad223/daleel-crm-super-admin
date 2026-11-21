export type ProviderMfaStatus = "NOT_ENROLLED" | "ENROLLED";

export class ProviderMfaSettingsError extends Error {
  constructor(public readonly code: "unauthorized" | "csrf" | "invalid" | "retry" | "unavailable") {
    super("Provider security settings could not be completed.");
  }
}

function token(): string | null {
  const part = document.cookie.split(/;\s*/).find((item) => item.startsWith("XSRF-TOKEN="));
  if (!part) return null;
  try { return decodeURIComponent(part.slice("XSRF-TOKEN=".length)); } catch { return null; }
}

function errorFor(status: number): ProviderMfaSettingsError {
  if (status === 401 || status === 403) return new ProviderMfaSettingsError("unauthorized");
  if (status === 419) return new ProviderMfaSettingsError("csrf");
  if (status === 422) return new ProviderMfaSettingsError("invalid");
  if (status === 429) return new ProviderMfaSettingsError("retry");
  return new ProviderMfaSettingsError("unavailable");
}

async function request(path: string, method: "GET" | "POST", body?: Record<string, string>): Promise<Record<string, unknown>> {
  let headers: Record<string, string> = { Accept: "application/json" };
  if (method === "POST") {
    const csrf = await fetch("/api/sanctum/csrf-cookie", { credentials: "same-origin", cache: "no-store" });
    if (!csrf.ok) throw errorFor(csrf.status);
    const value = token();
    if (!value) throw new ProviderMfaSettingsError("csrf");
    headers = { ...headers, "Content-Type": "application/json", "X-XSRF-TOKEN": value };
  }
  let response: Response;
  try {
    response = await fetch(`/api/v1/super/auth/mfa/settings${path}`, {
      method, credentials: "same-origin", cache: "no-store", headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new ProviderMfaSettingsError("unavailable"); }
  if (!response.ok) throw errorFor(response.status);
  try {
    const json: unknown = await response.json();
    if (typeof json !== "object" || json === null || !("data" in json) || typeof json.data !== "object" || json.data === null || Array.isArray(json.data)) {
      throw new Error("Malformed envelope");
    }
    return json.data as Record<string, unknown>;
  } catch { throw new ProviderMfaSettingsError("unavailable"); }
}

export async function getProviderMfaStatus(): Promise<ProviderMfaStatus> {
  const data = await request("", "GET");
  if (data.state === "NOT_ENROLLED" || data.state === "ENROLLED") return data.state;
  throw new ProviderMfaSettingsError("unavailable");
}

export async function startProviderMfaEnrollment(password: string): Promise<{ secret: string; otpauthUri: string }> {
  if (!password) throw new ProviderMfaSettingsError("invalid");
  const data = await request("/enroll/start", "POST", { password });
  if (typeof data.secret !== "string" || typeof data.otpauth_uri !== "string" || !data.otpauth_uri.startsWith("otpauth://totp/")) {
    throw new ProviderMfaSettingsError("unavailable");
  }
  return { secret: data.secret, otpauthUri: data.otpauth_uri };
}

export async function confirmProviderMfaEnrollment(code: string): Promise<string[]> {
  if (!/^\d{6}$/.test(code)) throw new ProviderMfaSettingsError("invalid");
  const data = await request("/enroll/confirm", "POST", { code });
  if (data.state !== "REAUTHENTICATION_REQUIRED" || !Array.isArray(data.recovery_codes) || !data.recovery_codes.every((item) => typeof item === "string")) {
    throw new ProviderMfaSettingsError("unavailable");
  }
  return data.recovery_codes as string[];
}
