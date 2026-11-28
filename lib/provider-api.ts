export type ApiError = {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string[]>;
};

export type ProviderMe = { id: string; email: string; status: string; display_name: string | null; must_change_password: boolean; capabilities: string[]; is_root: boolean; mfa_enrolled: boolean; step_up_valid: boolean; step_up_requires_totp: boolean; authenticated_at: string; absolute_expires_at: string; step_up_expires_at: string | null; authorization_version: number; mfa_policy?: string };
export type ProviderTeamMember = { id: string; email: string; display_name: string | null; status: "ACTIVE" | "DISABLED"; must_change_password: boolean; is_root: boolean; mfa_enrolled: boolean; email_verified: boolean; capabilities: Array<{ key: string; granted_at: string; expires_at: string | null }> };
export const getProviderMe = () => providerGet<{ data: ProviderMe }>("/api/v1/super/auth/me");
export const getProviderAuthorization = () => providerGet<{ data: { capabilities: string[] } }>("/api/v1/super/auth/authorization");
export const changeMyProviderPassword = (payload: { current_password: string; new_password: string; new_password_confirmation: string }) => providerSend<{ data: { relogin_required: boolean } }>("/api/v1/super/auth/change-password", "POST", payload);
export const listProviderTeam = () => providerGet<{ data: ProviderTeamMember[] }>("/api/v1/super/team");
export const createProviderMember = (payload: { email: string; display_name?: string }) => providerSend<{ data: { id: string; email: string; display_name: string | null; temporary_password: string } }>("/api/v1/super/team", "POST", payload);
export const updateProviderMemberProfile = (id: string, payload: { display_name: string }) => providerSend<{ data: unknown }>(`/api/v1/super/team/${encodeURIComponent(id)}`, "PATCH", payload);
export const grantProviderCapability = (id: string, key: string) => providerSend<{ data: unknown }>(`/api/v1/super/team/${encodeURIComponent(id)}/capabilities`, "POST", { capability_key: key });
export const revokeProviderCapability = (id: string, key: string) => providerSend<{ data: unknown }>(`/api/v1/super/team/${encodeURIComponent(id)}/capabilities/${encodeURIComponent(key)}`, "DELETE");
export const setProviderMemberStatus = (id: string, status: "ACTIVE" | "DISABLED") => providerSend<{ data: unknown }>(`/api/v1/super/team/${encodeURIComponent(id)}/status`, "PATCH", { status });
export const resetProviderMemberPassword = (id: string, payload: { new_password?: string }) => providerSend<{ data: { relogin_required: boolean; temporary_password: string | null } }>(`/api/v1/super/team/${encodeURIComponent(id)}/reset-password`, "POST", payload);
export const resetProviderMemberMfa = (id: string) => providerSend<{ data: unknown }>(`/api/v1/super/team/${encodeURIComponent(id)}/mfa/reset`, "POST", {});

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

export function formatProviderError(
  error: unknown,
  locale: string,
  fallback?: { ar: string; en: string },
): string {
  const isAr = locale === "ar";
  const defaultMsg = isAr
    ? (fallback?.ar ?? "تعذر تنفيذ العملية. يرجى المحاولة مرة أخرى.")
    : (fallback?.en ?? "Unable to complete the request. Please try again.");

  const apiErr =
    error && typeof error === "object" && "status" in error
      ? (error as Partial<ApiError>)
      : null;

  const status = typeof apiErr?.status === "number" ? apiErr.status : 0;
  const code = typeof apiErr?.code === "string" ? apiErr.code.toUpperCase() : "";
  const rawMessage =
    typeof apiErr?.message === "string"
      ? apiErr.message.trim()
      : error instanceof Error
        ? error.message.trim()
        : "";
  const lower = rawMessage.toLowerCase();

  if (code === "PROVIDER_STEP_UP_REQUIRED") {
    return isAr
      ? "تتطلب هذه العملية تأكيد التحقق الأمني الإضافي (Step-Up) قبل المتابعة."
      : "This action requires fresh security step-up verification before continuing.";
  }

  if (status === 401 || code === "AUTH_UNAUTHENTICATED" || code === "PROVIDER_UNAUTHENTICATED") {
    return isAr
      ? "انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجددًا."
      : "Your session has expired. Please sign in again.";
  }

  if (status === 403 || code === "PERMISSION_DENIED" || code === "PROVIDER_ACCESS_DENIED") {
    return isAr
      ? "ليست لديك الصلاحية اللازمة لتنفيذ هذا الإجراء."
      : "You do not have permission to perform this action.";
  }

  if (status === 419 || code === "CSRF" || code === "AUTH_CSRF_INVALID") {
    return isAr
      ? "انتهت صلاحية رمز الحماية (CSRF). حدّث الصفحة وأعد المحاولة."
      : "Security token expired (CSRF). Please refresh the page and try again.";
  }

  if (status === 429 || code === "RATE_LIMITED") {
    return isAr
      ? "عدد الطلبات كبير جدًا في وقت قصير. يرجى الانتظار قليلًا والمحاولة مجددًا."
      : "Too many requests in a short time. Please wait a moment and try again.";
  }

  if (lower.includes("already been converted to a demo")) {
    return isAr
      ? "تم تحويل هذا الاستفسار بالفعل إلى بيئة تجريبية مسبقًا."
      : "This inquiry has already been converted to a demo workspace.";
  }

  if (lower.includes("already been converted to a b2b quotation")) {
    return isAr
      ? "تم تحويل هذا الاستفسار بالفعل إلى عرض سعر B2B مسبقًا."
      : "This inquiry has already been converted to a B2B quotation.";
  }

  if (lower.includes("already been converted to an invoice")) {
    return isAr
      ? "تم تحويل عرض السعر هذا بالفعل إلى فاتورة."
      : "This quotation has already been converted to an invoice.";
  }

  if (lower.includes("cannot convert a rejected")) {
    return isAr
      ? "لا يمكن تحويل عرض سعر مرفوض إلى فاتورة."
      : "Cannot convert a rejected quotation into an invoice.";
  }

  if (lower.includes("cannot convert a expired") || lower.includes("cannot convert an expired")) {
    return isAr
      ? "لا يمكن تحويل عرض سعر منتهي الصلاحية إلى فاتورة."
      : "Cannot convert an expired quotation into an invoice.";
  }

  if (lower.includes("only interactive demo sandbox")) {
    return isAr
      ? "هذا الإجراء متاح فقط لبيئات الديمو التجريبية."
      : "This action is only available for interactive demo sandbox workspaces.";
  }

  if (lower.includes("cannot lock an archived")) {
    return isAr
      ? "لا يمكن قفل شركة مؤرشفة."
      : "Cannot lock an archived company.";
  }

  if (lower.includes("must be in the future")) {
    return isAr
      ? "يجب أن يكون تاريخ انتهاء الديمو في المستقبل."
      : "Demo expiry date must be in the future.";
  }

  if (status === 409 || code === "CONFLICT" || code === "PROVIDER_REVISION_CONFLICT") {
    return isAr
      ? "تعارض الإجراء مع الحالة الحالية للسجل. حدّث الصفحة وتحقق من أحدث حالة."
      : rawMessage || "This action conflicts with the current record state. Refresh and try again.";
  }

  if (status === 422 || code === "VALIDATION_FAILED") {
    const firstField = apiErr?.fields ? Object.values(apiErr.fields).flat()[0] : undefined;
    if (firstField && !isAr) return firstField;
    if (isAr) {
      return firstField
        ? `يرجى التحقق من البيانات المدخلة (${firstField}).`
        : "يرجى التحقق من صحة البيانات المدخلة وإعادة المحاولة.";
    }
    return rawMessage || "Please check the submitted fields and try again.";
  }

  if (status >= 500 || code === "INTERNAL_ERROR") {
    return isAr
      ? "حدث خطأ غير متوقع في الخادم. يرجى المحاولة لاحقًا."
      : "An unexpected server error occurred. Please try again later.";
  }

  return !isAr && rawMessage ? rawMessage : defaultMsg;
}
