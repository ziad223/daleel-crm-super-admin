import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import CoreDashboardShell from "@/components/CoreDashboardShell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const configured = process.env.CORE_API_INTERNAL_URL;
  const publicOrigin = process.env.CORE_PUBLIC_ORIGIN;
  if (!host || !configured || !publicOrigin) redirect("/login");
  let authenticated = false;
  try {
    const upstream = new URL(configured);
    const publicUrl = new URL(publicOrigin);
    const allowedInternalHosts = (process.env.CORE_API_ALLOWED_INTERNAL_HOSTS ?? "daleel-api,api,127.0.0.1,localhost")
      .split(",").map((part) => part.trim().toLowerCase()).filter((part) => /^[a-z0-9.-]+$/.test(part));
    if (upstream.username || upstream.password || upstream.pathname !== "/" ||
      (upstream.protocol !== "https:" && !(upstream.protocol === "http:" &&
        allowedInternalHosts.includes(upstream.hostname.toLowerCase()))) ||
      publicUrl.host !== host || publicUrl.pathname !== "/" || publicUrl.username || publicUrl.password ||
      publicUrl.search || publicUrl.hash || (publicUrl.protocol !== "https:" &&
        !(publicUrl.protocol === "http:" && (publicUrl.hostname === "127.0.0.1" ||
          publicUrl.hostname === "localhost" || publicUrl.hostname.endsWith(".localhost"))))) {
      throw new Error("Core origin invalid");
    }
    const response = await fetch(new URL("/api/v1/super/auth/me", publicUrl), {
      headers: {
        Origin: publicUrl.origin,
        Cookie: (await cookies()).toString(),
      },
      cache: "no-store",
    });
    authenticated = response.ok;
  } catch { authenticated = false; }
  if (!authenticated) redirect("/login");
  return <CoreDashboardShell>{children}</CoreDashboardShell>;
}
