import { NextRequest, NextResponse } from "next/server";
import { request as httpRequest, IncomingHttpHeaders } from "node:http";
import { request as httpsRequest } from "node:https";

export const runtime = "nodejs";

const MAX_JSON_BODY_BYTES = 1024 * 1024;
const MAX_MULTIPART_BODY_BYTES = 10 * 1024 * 1024;

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function allowedInternalHosts(): string[] {
  const raw = process.env.CORE_API_ALLOWED_INTERNAL_HOSTS ?? "daleel-api,api,127.0.0.1,localhost";
  return raw.split(",").map((part) => part.trim().toLowerCase()).filter((part) => /^[a-z0-9.-]+$/.test(part));
}

async function sendToCore(target: URL, method: string, headers: Record<string, string>, body?: ArrayBuffer) {
  return new Promise<{ status: number; headers: IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const client = (target.protocol === "https:" ? httpsRequest : httpRequest)(target, {
      method, headers, timeout: 15000,
    }, (response) => {
      response.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 6 * 1024 * 1024) response.destroy(new Error("Core response too large"));
        else chunks.push(chunk);
      });
      response.on("error", reject);
      response.on("end", () => resolve({
        status: response.statusCode ?? 502, headers: response.headers, body: Buffer.concat(chunks),
      }));
    });
    client.on("timeout", () => client.destroy(new Error("Core timeout")));
    client.on("error", reject);
    client.end(body ? Buffer.from(body) : undefined);
  });
}

// This server route is the only browser-facing bridge to the Core API. It has
// no database credential and never accepts a tenant selector from the client.
async function forward(request: NextRequest, segments: string[]) {
  const allowed = (segments[0] === "v1" &&
    (segments[1] === "super" || segments[1] === "provider")) ||
    segments.join("/") === "sanctum/csrf-cookie";
  if (!allowed || segments.some((part) => !/^[A-Za-z0-9._~-]+$/.test(part) || part === "." || part === "..")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const configured = process.env.CORE_API_INTERNAL_URL;
  const publicConfigured = process.env.CORE_PUBLIC_ORIGIN;
  if (!configured || !publicConfigured) return NextResponse.json({ error: "Core unavailable" }, { status: 503 });
  let upstream: URL;
  let publicUrl: URL;
  try {
    upstream = new URL(configured);
    publicUrl = new URL(publicConfigured);
    if (upstream.username || upstream.password || upstream.search || upstream.hash || upstream.pathname !== "/" ||
      (upstream.protocol !== "https:" && !(upstream.protocol === "http:" &&
        allowedInternalHosts().includes(upstream.hostname.toLowerCase()))) ||
      publicUrl.username || publicUrl.password || publicUrl.search || publicUrl.hash || publicUrl.pathname !== "/" ||
      (publicUrl.protocol !== "https:" && !(publicUrl.protocol === "http:" &&
        (publicUrl.hostname === "127.0.0.1" || publicUrl.hostname === "localhost" || publicUrl.hostname.endsWith(".localhost"))))) {
      throw new Error("Invalid Core origin");
    }
  } catch {
    return NextResponse.json({ error: "Core unavailable" }, { status: 503 });
  }

  const origin = publicUrl.origin;
  const suppliedOrigin = request.headers.get("origin");
  if (request.headers.get("host") !== publicUrl.host || (suppliedOrigin && suppliedOrigin !== origin) ||
    (!["GET", "HEAD"].includes(request.method) && suppliedOrigin !== origin)) {
    return NextResponse.json({ error: "Origin denied" }, { status: 403 });
  }

  const isAttachmentGet = request.method === "GET" &&
    segments[0] === "v1" &&
    (segments[1] === "provider" || segments[1] === "super") &&
    segments[2] === "tickets" &&
    segments[3] === "attachments";

  const isCsvExportGet = request.method === "GET" &&
    segments[0] === "v1" &&
    (segments[1] === "provider" || segments[1] === "super") &&
    segments[2] === "reports" &&
    segments[3] === "export";

  const headers: Record<string, string> = {
    Accept: isAttachmentGet
      ? "image/webp,image/png,image/jpeg,application/json;q=0.9,*/*;q=0.1"
      : isCsvExportGet
        ? "text/csv,application/json;q=0.9,*/*;q=0.1"
        : "application/json",
    Host: publicUrl.host,
    Origin: origin,
  };
  for (const name of ["content-type", "cookie", "x-xsrf-token", "idempotency-key", "x-request-id"]) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }

  const contentType = headers["content-type"] ?? "";
  const isMultipart = /^multipart\/form-data\b/i.test(contentType);
  const maxBodyBytes = isMultipart ? MAX_MULTIPART_BODY_BYTES : MAX_JSON_BODY_BYTES;

  const target = new URL(segments.join("/") === "sanctum/csrf-cookie"
    ? "/sanctum/csrf-cookie" : `/api/${segments.join("/")}`, upstream);
  target.search = request.nextUrl.search;
  try {
    const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
    if (body && body.byteLength > maxBodyBytes) return NextResponse.json({ error: "Request too large" }, { status: 413 });
    if (body) headers["content-length"] = String(body.byteLength);
    const response = await sendToCore(target, request.method, headers, body);
    const noBody = request.method === "HEAD" || [204, 304].includes(response.status);
    const result = new NextResponse(noBody ? null : new Uint8Array(response.body), { status: response.status });
    const type = single(response.headers["content-type"]);
    const isBinaryImage = Boolean(type && /^image\/(png|jpeg|webp)\b/i.test(type));
    const isCsv = Boolean(type && /^text\/csv\b/i.test(type));
    const upstreamCacheControl = single(response.headers["cache-control"]);
    result.headers.set(
      "Cache-Control",
      isBinaryImage && upstreamCacheControl ? upstreamCacheControl : "no-store, private",
    );
    if (type) result.headers.set("Content-Type", type);
    const disposition = single(response.headers["content-disposition"]);
    if (disposition && isCsv) {
      result.headers.set("Content-Disposition", disposition);
    }
    const nosniff = single(response.headers["x-content-type-options"]);
    if (nosniff || isBinaryImage || isCsv) {
      result.headers.set("X-Content-Type-Options", nosniff ?? "nosniff");
    }
    const cookies = response.headers["set-cookie"];
    for (const cookie of Array.isArray(cookies) ? cookies : cookies ? [cookies] : []) result.headers.append("Set-Cookie", cookie);
    const requestId = single(response.headers["x-request-id"]);
    if (requestId) result.headers.set("X-Request-ID", requestId);
    return result;
  } catch {
    return NextResponse.json({ error: "Core unavailable" }, { status: 503 });
  }
}

type Context = { params: Promise<{ path: string[] }> };
export async function GET(request: NextRequest, context: Context) { return forward(request, (await context.params).path); }
export async function POST(request: NextRequest, context: Context) { return forward(request, (await context.params).path); }
export async function PUT(request: NextRequest, context: Context) { return forward(request, (await context.params).path); }
export async function PATCH(request: NextRequest, context: Context) { return forward(request, (await context.params).path); }
export async function DELETE(request: NextRequest, context: Context) { return forward(request, (await context.params).path); }
