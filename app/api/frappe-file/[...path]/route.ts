import { NextRequest, NextResponse } from "next/server";
import { frappeBaseForRequest } from "@/lib/frappe/tenant";

/**
 * Tenant-aware file proxy.
 *
 * Streams a Frappe-hosted file (`/files/...` public, or `/private/files/...`
 * which Frappe permission-checks) from the backend this request is pinned to.
 * Images are referenced by relative paths; the browser can't reach a
 * per-tenant backend directly, and the tenant is identified by an httpOnly
 * cookie only readable server-side — so delivery has to go through here.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const segs = path || [];
  const root = segs[0];

  // Only the two file roots are ever served, and never a traversal.
  if (root !== "files" && root !== "private") {
    return new NextResponse("Not found", { status: 404 });
  }
  if (root === "private" && segs[1] !== "files") {
    return new NextResponse("Not found", { status: 404 });
  }
  if (segs.some((s) => s === ".." || s === "." || s.includes("\\") || s.includes("/"))) {
    return new NextResponse("Bad request", { status: 400 });
  }

  const base = frappeBaseForRequest();
  const target = new URL(`/${segs.map(encodeURIComponent).join("/")}`, base);
  target.search = new URL(req.url).search;

  // Forward the session so Frappe can permission-check private files;
  // public files ignore it.
  const sid = req.cookies.get("sid")?.value;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: sid ? { Cookie: `sid=${sid}` } : {},
      cache: "no-store",
    });
  } catch {
    return new NextResponse("Upstream unavailable", { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return new NextResponse("Not found", { status: upstream.status || 404 });
  }

  const headers = new Headers();
  const ct = upstream.headers.get("content-type");
  if (ct) headers.set("content-type", ct);
  const cl = upstream.headers.get("content-length");
  if (cl) headers.set("content-length", cl);
  // Content is addressed by filename; a short private cache is safe.
  headers.set("cache-control", "private, max-age=3600");

  return new NextResponse(upstream.body, { status: 200, headers });
}
