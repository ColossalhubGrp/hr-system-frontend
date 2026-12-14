/**
 * Server-only: fetch + cache the compiled access policy the BFF uses to gate
 * API endpoints by capability instead of a hardcoded prefix list.
 *
 * The policy (role -> capability codes, endpoint -> required code) is seeded
 * identically on every site by the backend (recruitment_app.access.seed) and
 * edited from the roles console. We fetch it from the SAME Frappe base the
 * request forwards to, authenticated with the caller's own sid — so it always
 * resolves (no cross-backend service creds needed) and reflects that site's
 * live policy. Cached 60s per base, stale-while-revalidate.
 *
 * FAIL-SAFE: on any fetch failure `getCompiledPolicy` returns null and the BFF
 * falls back to the baked-in `roleAllowedEndpointPrefixes` — i.e. today's
 * behaviour. A policy outage never opens access and never locks users out.
 */

import { frappeRequest } from "@/lib/recruitment/frappe-server-client";

export type EndpointRule = { prefix: string; code: string };

export type CompiledPolicy = {
  /** role name -> granted capability codes */
  roles: Record<string, string[]>;
  endpoints: EndpointRule[];
  routes: EndpointRule[];
  guest_endpoints: string[];
  public_routes: string[];
  exclusive_roles: string[];
  session_codes: string[];
  manage_capability: string;
};

type CacheEntry = { policy: CompiledPolicy; fetchedAt: number };

const TTL_MS = 60_000;
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CompiledPolicy | null>>();

const keyFor = (base: string | undefined) => base || "__default__";

async function fetchPolicy(
  baseUrl: string | undefined,
  sid: string | undefined,
): Promise<CompiledPolicy | null> {
  try {
    const policy = await frappeRequest<CompiledPolicy>(
      "recruitment_app.api.access_policy.get_access_policy",
      { method: "POST", params: {}, sid, baseUrl },
    );
    if (!policy || typeof policy !== "object" || !policy.roles || !policy.endpoints) {
      return null;
    }
    return policy;
  } catch {
    return null;
  }
}

/**
 * Return the compiled policy for `baseUrl`, or null if it can't be fetched.
 * Serves a cached copy within the TTL; refreshes in the background when stale.
 */
export async function getCompiledPolicy(
  baseUrl: string | undefined,
  sid: string | undefined,
): Promise<CompiledPolicy | null> {
  const key = keyFor(baseUrl);
  const now = Date.now();
  const cached = cache.get(key);

  if (cached && now - cached.fetchedAt < TTL_MS) return cached.policy;

  // Stale copy: serve it and refresh in the background.
  if (cached) {
    if (!inflight.has(key)) {
      const p = fetchPolicy(baseUrl, sid)
        .then((fresh) => {
          if (fresh) cache.set(key, { policy: fresh, fetchedAt: Date.now() });
          return fresh;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    return cached.policy;
  }

  // Cold: must fetch now (dedupe concurrent cold fetches).
  if (!inflight.has(key)) {
    const p = fetchPolicy(baseUrl, sid)
      .then((fresh) => {
        if (fresh) cache.set(key, { policy: fresh, fetchedAt: Date.now() });
        return fresh;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return inflight.get(key)!;
}

/**
 * Capabilities a caller holds, applying candidate/employer exclusivity: if the
 * caller holds an exclusive external role, their caps come from those roles
 * ALONE (an external persona must never inherit internal access).
 *
 * `rawRolesLower` is the caller's Frappe roles, lower-cased (as
 * `resolveRoleFromSid` returns them).
 */
export function capsForRoles(
  rawRolesLower: string[],
  policy: CompiledPolicy,
): Set<string> {
  const byLower = new Map<string, string[]>();
  for (const [name, codes] of Object.entries(policy.roles)) {
    byLower.set(name.toLowerCase(), codes);
  }
  const exclusiveLower = new Set(
    (policy.exclusive_roles || []).map((r) => r.toLowerCase()),
  );
  const held = rawRolesLower.map((r) => r.toLowerCase());
  const heldExclusive = held.filter((r) => exclusiveLower.has(r));
  const effective = heldExclusive.length ? heldExclusive : held;

  const caps = new Set<string>(policy.session_codes || []);
  for (const r of effective) {
    const codes = byLower.get(r);
    if (codes) for (const c of codes) caps.add(c);
  }
  return caps;
}

/**
 * An endpoint is allowed if ANY endpoint rule whose prefix matches carries a
 * code the caller holds. No matching rule => denied (fail closed), exactly like
 * the baked-in allow-list.
 */
export function isEndpointAllowedForCaps(
  endpoint: string,
  caps: Set<string>,
  policy: CompiledPolicy,
): boolean {
  for (const rule of policy.endpoints) {
    if (
      (endpoint === rule.prefix || endpoint.startsWith(rule.prefix)) &&
      caps.has(rule.code)
    ) {
      return true;
    }
  }
  return false;
}
