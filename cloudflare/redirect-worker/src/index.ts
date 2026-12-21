/**
 * Saviora Cloudflare Edge Redirect Worker
 *
 * Handles requests to retired/disconnected subdomains (e.g. dashboard.saviora.app)
 * directly at the Cloudflare edge without contacting the disconnected origin server.
 *
 * Rule resolution order:
 *   1. Exact host + path+query rule from Saviora CMS (via Cloudflare KV or live edge-manifest)
 *   2. Exact host + normalized path rule from Saviora CMS
 *   3. Built-in canonical 301 mapping for Saviora marketing/SEO URLs on dashboard.saviora.app
 *   4. Configurable HTTP 410 Gone for retired/non-existing dashboard.saviora.app paths
 */

interface EdgeManifestRule {
  sourceHost: string;
  sourcePath: string;
  destinationUrl: string;
  redirectType: number;
  preserveQuery: boolean;
}

interface EdgeManifest {
  generatedAt: string;
  primaryOrigin: string;
  count: number;
  rules: EdgeManifestRule[];
}

interface KVNamespaceLike {
  get(key: string, type: "json"): Promise<EdgeManifest | null>;
}

export interface Env {
  PRIMARY_ORIGIN?: string;
  MANIFEST_API_URL?: string;
  REDIRECT_EDGE_TOKEN?: string;
  DEFAULT_RETIRED_STATUS?: string; // "410" (default)
  SAVIORA_REDIRECTS_KV?: KVNamespaceLike;
}

const DEFAULT_PRIMARY_ORIGIN = "https://saviora.app";

const CANONICAL_PATH_ALIASES: Record<string, string> = {
  "/terms": "/terms-and-conditions",
  "/privacy": "/privacy-policy",
  "/recurring-transactions": "/features/recurring-transactions",
  "/free-tools/salary-and-tax-tools": "/free-tools/salary-tax-calculators",
};

const MARKETING_EXACT_PATHS = new Set([
  "/",
  "/features",
  "/pricing",
  "/about",
  "/contact",
  "/blog",
  "/help",
  "/careers",
  "/changelog",
  "/coming-soon",
  "/privacy-policy",
  "/terms-and-conditions",
  "/refund-policy",
  "/expense-tracker",
  "/income-tracker",
  "/monthly-budget-planning",
  "/savings-goals",
  "/financial-analytics",
  "/multi-currency-management",
  "/free-tools",
  "/terms",
  "/privacy",
  "/recurring-transactions",
]);

const MARKETING_PREFIXES = ["/free-tools/", "/blog/", "/help/", "/features/"];

function normalizePath(rawPathname: string): string {
  let pathname = rawPathname.replace(/\/{2,}/g, "/");
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }
  return pathname;
}

function isKnownMarketingPath(normPath: string): boolean {
  if (MARKETING_EXACT_PATHS.has(normPath)) return true;
  return MARKETING_PREFIXES.some((prefix) => normPath.startsWith(prefix));
}

function buildLocation(
  rule: EdgeManifestRule,
  primaryOrigin: string,
  incomingSearch: string
): string {
  const isAbs = /^https?:\/\//i.test(rule.destinationUrl);
  const target = isAbs
    ? new URL(rule.destinationUrl)
    : new URL(rule.destinationUrl, primaryOrigin);

  if (rule.preserveQuery && incomingSearch && incomingSearch.length > 1) {
    const incoming = new URLSearchParams(incomingSearch);
    incoming.forEach((value, key) => {
      if (!target.searchParams.has(key)) {
        target.searchParams.append(key, value);
      }
    });
  }
  return target.toString();
}

async function loadManifest(env: Env): Promise<EdgeManifest | null> {
  // 1. Prefer Cloudflare KV (instant edge read, zero origin latency)
  if (env.SAVIORA_REDIRECTS_KV) {
    try {
      const kvManifest = await env.SAVIORA_REDIRECTS_KV.get(
        "redirects_manifest",
        "json"
      );
      if (kvManifest && Array.isArray(kvManifest.rules)) {
        return kvManifest;
      }
    } catch {
      // Fall through to live manifest endpoint
    }
  }

  // 2. Fallback: fetch from Saviora CMS edge-manifest API with Cloudflare edge caching
  if (env.MANIFEST_API_URL && env.REDIRECT_EDGE_TOKEN) {
    try {
      const res = await fetch(env.MANIFEST_API_URL, {
        headers: {
          Authorization: `Bearer ${env.REDIRECT_EDGE_TOKEN}`,
        },
        // @ts-expect-error Cloudflare Workers fetch init option
        cf: { cacheEverything: true, cacheTtl: 60 },
      });
      if (res.ok) {
        return (await res.json()) as EdgeManifest;
      }
    } catch {
      // Fall through to built-in rules
    }
  }

  return null;
}

function goneResponse(pathLabel: string): Response {
  return new Response(
    `410 Gone — ${pathLabel} has been permanently retired. Visit https://saviora.app/`,
    {
      status: 410,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    const normPath = normalizePath(url.pathname);
    const search = url.search || "";
    const pathWithSearch = search ? `${normPath}${search}` : normPath;
    const primaryOrigin = env.PRIMARY_ORIGIN || DEFAULT_PRIMARY_ORIGIN;

    // 1. Load CMS-managed redirect manifest from KV or live API
    const manifest = await loadManifest(env);
    if (manifest && manifest.rules.length > 0) {
      const ruleMap = new Map<string, EdgeManifestRule>();
      for (const r of manifest.rules) {
        ruleMap.set(`${r.sourceHost}|${r.sourcePath}`, r);
      }

      const candidateKeys = [
        ...(search ? [`${host}|${pathWithSearch}`] : []),
        `${host}|${normPath}`,
        ...(host === "saviora.app" && search ? [`*|${pathWithSearch}`] : []),
        ...(host === "saviora.app" ? [`*|${normPath}`] : []),
      ];

      for (const key of candidateKeys) {
        const matched = ruleMap.get(key);
        if (matched) {
          if (matched.redirectType === 410) {
            return goneResponse(`${host}${normPath}`);
          }
          const status = matched.redirectType === 302 ? 302 : 301;
          const location = buildLocation(matched, primaryOrigin, search);
          return Response.redirect(location, status);
        }
      }
    }

    // 2. Canonical www.saviora.app -> https://saviora.app (301)
    if (host === "www.saviora.app") {
      const resolvedPath = CANONICAL_PATH_ALIASES[normPath] || normPath;
      const target = new URL(`${resolvedPath}${search}`, primaryOrigin);
      return Response.redirect(target.toString(), 301);
    }

    // 3. Retired testing subdomain dashboard.saviora.app (disconnected origin)
    if (host === "dashboard.saviora.app") {
      if (isKnownMarketingPath(normPath)) {
        const resolvedPath = CANONICAL_PATH_ALIASES[normPath] || normPath;
        // Strip non-canonical blog filter parameters on /blog
        const resolvedSearch =
          resolvedPath === "/blog" &&
          (url.searchParams.has("category") || url.searchParams.has("search"))
            ? ""
            : search;
        const target = new URL(`${resolvedPath}${resolvedSearch}`, primaryOrigin);
        return Response.redirect(target.toString(), 301);
      }

      // Non-existing / retired testing URLs return 410 Gone (never blanket-redirected to /)
      return goneResponse(`dashboard.saviora.app${normPath}`);
    }

    // 4. For any other host, forward upstream normally
    return fetch(request);
  },
};

export default worker;
