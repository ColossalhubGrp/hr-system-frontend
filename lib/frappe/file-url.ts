import { publicEnv } from "@/lib/env";

/**
 * Turn a Frappe file reference into a URL the browser can actually load.
 *
 * Multi-tenant (Model 2) note: each tenant stores its uploads on its own
 * backend/disk, but the single frontend build only knows one static
 * `NEXT_PUBLIC_FRAPPE_URL`. Pointing an <img> straight at that constant
 * loads the wrong (or non-existent) file on a tenant subdomain. So relative
 * file paths are routed through `/api/frappe-file/...`, which reads the
 * httpOnly tenant cookie server-side and fetches from the correct backend.
 *
 * - Already-absolute URLs are returned unchanged.
 * - `/files/...` and `/private/files/...` go through the tenant-aware proxy.
 * - Any other absolute path falls back to the configured base (legacy).
 */
export function resolveFrappeFileUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  if (raw.startsWith("/files/") || raw.startsWith("/private/files/")) {
    return `/api/frappe-file${raw}`;
  }
  if (raw.startsWith("/")) {
    try {
      return new URL(raw, publicEnv.NEXT_PUBLIC_FRAPPE_URL).toString();
    } catch {
      return null;
    }
  }
  return null;
}
