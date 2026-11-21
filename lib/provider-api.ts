export type ApiError = { status: number; code: string; message: string };

export async function providerGet<T>(path: string): Promise<T> {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
  if (!response.ok) throw await errorFrom(response);
  return response.json() as Promise<T>;
}

export async function providerSend<T>(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown, idempotencyKey?: string): Promise<T> {
  const csrf = await fetch("/api/sanctum/csrf-cookie", { credentials: "same-origin", cache: "no-store" });
  if (!csrf.ok) throw { status: csrf.status, code: "CSRF", message: "CSRF" } satisfies ApiError;
  const token = document.cookie.split("; ").find((part) => part.startsWith("XSRF-TOKEN="))?.slice(11);
  if (!token) throw { status: 419, code: "CSRF", message: "CSRF" } satisfies ApiError;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-XSRF-TOKEN": decodeURIComponent(token),
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const response = await fetch(path, {
    method, credentials: "same-origin", cache: "no-store", headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw await errorFrom(response);
  return response.json() as Promise<T>;
}

async function errorFrom(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
  return { status: response.status, code: body?.error?.code ?? "HTTP", message: body?.error?.message ?? "Request failed" };
}
