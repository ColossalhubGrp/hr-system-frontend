import { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { frappeGuestCall, tenantBaseUrl } from "@/lib/frappe/guest-call";
import { TENANT_COOKIE } from "@/lib/frappe/tenant";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * WhatsApp "open in app" deep-link landing.
 *
 * The bot mints a single-use token (bound to the already-identified employee's
 * user) and sends `https://<web>/wa/open/<token>[?tenant=<host>]`. This route
 * redeems that token against the right Frappe backend — which logs in AS that
 * user and returns a fresh `sid` — then sets the session cookies on this domain
 * (exactly as the password login does) and redirects into the app, already
 * signed in. The token is one-time and short-lived; see deeplink.py.
 */

function safePath(p: unknown): string {
  const s = typeof p === "string" ? p : "";
  // Same-site absolute paths only — never an open redirect.
  if (!s.startsWith("/") || s.startsWith("//")) return "/me";
  return s;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const env = serverEnv();
  const { token } = await context.params;
  const tenant = req.nextUrl.searchParams.get("tenant") || undefined;
  const origin = req.nextUrl.origin;

  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/login?e=${reason}`, origin));

  if (!token) return fail("link");

  // A tenant host rides in on the URL and is UNTRUSTED — only a valid
  // *.colossalhub.com host is accepted (tenantBaseUrl enforces this).
  const base = tenant ? tenantBaseUrl(tenant) : env.FRAPPE_URL;
  if (tenant && !base) return fail("link");

  const result = await frappeGuestCall<{
    ok?: boolean;
    sid?: string;
    user?: string;
    full_name?: string;
    path?: string;
  }>(
    "colossal_bi.bi_chatbot.whatsapp.deeplink.redeem",
    { token },
    { baseUrl: base || env.FRAPPE_URL },
  );

  if (!result.ok || !result.data?.sid) return fail("link");

  const { sid, user, full_name } = result.data;
  const path = safePath(result.data.path);

  const res = NextResponse.redirect(new URL(path, origin));

  const shared = {
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };

  // Mirror the cookies the password login sets so the workspace + BFF
  // treat this exactly like any other signed-in session.
  res.cookies.set("sid", sid as string, { httpOnly: true, ...shared });
  if (user) res.cookies.set("user_id", user, { ...shared });
  if (full_name) res.cookies.set("full_name", full_name, { ...shared });
  res.cookies.set("system_user", "yes", { ...shared });
  res.cookies.set("last_seen", String(Math.floor(Date.now() / 1000)), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });

  // Pin the tenant so every later server-side call targets its backend.
  if (tenant) {
    res.cookies.set(TENANT_COOKIE, tenant, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  return res;
}
