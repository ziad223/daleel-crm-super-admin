export type ProviderSetupFailure = "closed" | "csrf" | "invalid" | "retry" | "unavailable";

export class ProviderSetupError extends Error {
  constructor(public readonly code: ProviderSetupFailure) {
    super("Provider setup could not be completed.");
    this.name = "ProviderSetupError";
  }
}

export type ProviderSetupInput = {
  bootstrap_secret: string;
  email: string;
  password: string;
  password_confirmation: string;
};

function failure(status: number): ProviderSetupError {
  if (status === 403 || status === 409) return new ProviderSetupError("closed");
  if (status === 419) return new ProviderSetupError("csrf");
  if (status === 422) return new ProviderSetupError("invalid");
  if (status === 429) return new ProviderSetupError("retry");
  return new ProviderSetupError("unavailable");
}

export function isSetupPasswordValid(password: string): boolean {
  return Array.from(password).length >= 14 && new TextEncoder().encode(password).length <= 72 &&
    /\p{Ll}/u.test(password) && /\p{Lu}/u.test(password) && /\p{N}/u.test(password) &&
    /[\p{P}\p{S}]/u.test(password);
}

async function setupPost(path: string, body: Record<string, string>): Promise<Response> {
  try {
    const csrf = await fetch("/api/sanctum/csrf-cookie", {
      credentials: "same-origin", cache: "no-store",
    });
    if (!csrf.ok) throw failure(csrf.status);
    const rawToken = document.cookie.split(";").map((part) => part.trim())
      .find((part) => part.startsWith("XSRF-TOKEN="))?.slice(11);
    if (!rawToken) throw new ProviderSetupError("csrf");
    let token: string;
    try { token = decodeURIComponent(rawToken); }
    catch { throw new ProviderSetupError("csrf"); }
    const response = await fetch(path, {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-XSRF-TOKEN": token },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw failure(response.status);
    return response;
  } catch (error) {
    if (error instanceof ProviderSetupError) throw error;
    throw new ProviderSetupError("unavailable");
  }
}

async function responseData(response: Response): Promise<Record<string, unknown>> {
  try {
    const envelope: unknown = await response.json();
    if (typeof envelope === "object" && envelope !== null && "data" in envelope &&
      typeof envelope.data === "object" && envelope.data !== null && !Array.isArray(envelope.data)) {
      return envelope.data as Record<string, unknown>;
    }
  } catch { /* Malformed responses must not expose upstream content. */ }
  throw new ProviderSetupError("unavailable");
}

export async function checkProviderSetup(): Promise<void> {
  const response = await setupPost("/api/v1/super/setup/status", {});
  if (response.status !== 200 || (await responseData(response)).state !== "AVAILABLE") {
    throw new ProviderSetupError("unavailable");
  }
}

export async function createProviderSetup(input: ProviderSetupInput): Promise<void> {
  if (!input.bootstrap_secret.trim() || !input.email.trim() || !isSetupPasswordValid(input.password) ||
    input.password !== input.password_confirmation) {
    throw new ProviderSetupError("invalid");
  }
  const response = await setupPost("/api/v1/super/setup", {
    bootstrap_secret: input.bootstrap_secret,
    email: input.email.trim(),
    password: input.password,
    password_confirmation: input.password_confirmation,
  });
  const data = await responseData(response);
  if (response.status !== 201 || data.status !== "created" || data.next !== "LOGIN_AVAILABLE") {
    throw new ProviderSetupError("unavailable");
  }
}
