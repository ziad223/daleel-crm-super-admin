export type ApiError = {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string[]>;
};

function readXsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const part = document.cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith("XSRF-TOKEN="));
  if (!part) return null;
  try {
    const decoded = decodeURIComponent(part.slice("XSRF-TOKEN=".length));
    return decoded || null;
  } catch {
    return null;
  }
}

export async function ensureProviderCsrf(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const existing = readXsrfCookie();
    if (existing) return existing;
  }
  const csrf = await fetch("/api/sanctum/csrf-cookie", {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!csrf.ok) {
    throw { status: csrf.status, code: "CSRF", message: "CSRF verification failed." } satisfies ApiError;
  }
  const token = readXsrfCookie();
  if (!token) {
    throw { status: 419, code: "CSRF", message: "CSRF cookie missing." } satisfies ApiError;
  }
  return token;
}

export async function providerGet<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw await errorFrom(response);
  return response.json() as Promise<T>;
}

export async function providerSend<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
  idempotencyKey?: string,
): Promise<T> {
  let token = await ensureProviderCsrf(false);
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const buildHeaders = (xsrf: string): Record<string, string> => {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-XSRF-TOKEN": xsrf,
    };
    if (!isFormData && body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    return headers;
  };

  const payload = body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body);

  let response = await fetch(path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: buildHeaders(token),
    body: payload,
  });

  if (response.status === 419) {
    token = await ensureProviderCsrf(true);
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: buildHeaders(token),
      body: payload,
    });
  }

  if (!response.ok) throw await errorFrom(response);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function errorFrom(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string; fields?: Record<string, string[]> };
  } | null;
  const fields = body?.error?.fields;
  const firstField = fields ? Object.values(fields).flat()[0] : undefined;
  return {
    status: response.status,
    code: body?.error?.code ?? "HTTP",
    message: firstField || body?.error?.message || "Request failed",
    fields,
  };
}
