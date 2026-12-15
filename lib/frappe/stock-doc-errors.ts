import "server-only";
import { FrappeRequestError } from "./client";

/**
 * Shared error→FormState mapping for the buying/selling document actions.
 * Re-throws Next's redirect/notFound sentinels, unwraps Frappe's
 * `_server_messages` / `exception` bodies into a plain sentence, and falls
 * back to friendly copy for 401/403/417/5xx. Imported only by "use server"
 * action files.
 */
export type StockFormState = { error?: string; fieldErrors?: Record<string, string> };

export function fieldErrorsFrom(issues: Array<{ path: (string | number)[]; message: string }>): StockFormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { fieldErrors, error: "Please fix the highlighted fields." };
}

export function toStockFormState(err: unknown): StockFormState {
  if (typeof err === "object" && err !== null) {
    const digest = (err as { digest?: unknown }).digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) throw err;
    if (digest === "NEXT_NOT_FOUND") throw err;
  }
  if (err instanceof Error && !(err instanceof FrappeRequestError)) {
    return { error: err.message };
  }
  const raw = err instanceof Error ? err.message : "";
  const status = err instanceof FrappeRequestError ? err.status : undefined;
  const detail = err instanceof FrappeRequestError ? err.detail : undefined;
  return { error: friendly(raw, status, detail) };
}

function friendly(raw: string, status?: number, detail?: unknown): string {
  const real = extractFrappeMessage(detail);
  if (real) return real;
  const s = raw.toLowerCase();
  if (s.includes("403") || s.includes("forbidden") || s.includes("permission")) {
    return "You don't have permission to do that.";
  }
  if (s.includes("401") || s.includes("unauthorized") || s.includes("login")) {
    return "Your session has expired — refresh the page and sign in again.";
  }
  if (status && status >= 500) {
    return "The server couldn't complete that. Check the items and party still exist, then try again.";
  }
  if (s.includes("417") || s.includes("expectation failed")) {
    return "Couldn't save — the values didn't line up with what the system expected.";
  }
  return "Something went wrong. Please try again.";
}

function extractFrappeMessage(detail: unknown): string | null {
  if (!detail || typeof detail !== "object") return null;
  const obj = detail as Record<string, unknown>;
  const exc = obj.exception;
  if (typeof exc === "string" && exc.trim()) {
    const stripped = stripHtml(exc.replace(/^[\w.]+:\s*/, "")).trim();
    if (stripped) return stripped;
  }
  const sm = obj._server_messages;
  if (typeof sm === "string") {
    try {
      const arr = JSON.parse(sm) as unknown;
      if (!Array.isArray(arr) || arr.length === 0) return null;
      const parsed = arr.map((e) => (typeof e === "string" ? JSON.parse(e) : e)) as Array<{
        message?: string;
        indicator?: string;
      }>;
      const errRow = parsed.find((e) => e?.indicator === "red" || e?.indicator === "orange");
      const pick = errRow ?? parsed[0];
      const msg = pick?.message;
      if (msg) return stripHtml(String(msg)).trim();
    } catch {
      /* fall through */
    }
  }
  return null;
}

function stripHtml(input: string): string {
  return input
    .replace(/<\s*(br|\/li|\/p|\/div|\/ul|\/ol)\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
