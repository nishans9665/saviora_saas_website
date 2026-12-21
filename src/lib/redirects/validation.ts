export const PRIMARY_DOMAIN = "saviora.app";
export const PRIMARY_ORIGIN = "https://saviora.app";

export const ALLOWED_SOURCE_HOSTS = [
  "*",
  "saviora.app",
  "www.saviora.app",
  "dashboard.saviora.app",
] as const;

export type AllowedSourceHost = (typeof ALLOWED_SOURCE_HOSTS)[number];

const PROTECTED_SYSTEM_PREFIXES = [
  "/admin",
  "/login-admin",
  "/api",
  "/_next",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
];

const KNOWN_LIVE_PRODUCTION_PATHS = new Set([
  "/",
  "/features",
  "/pricing",
  "/blog",
  "/help",
  "/free-tools",
  "/about",
  "/contact",
  "/careers",
  "/changelog",
  "/privacy-policy",
  "/terms-and-conditions",
  "/refund-policy",
  "/income-tracker",
  "/expense-tracker",
  "/monthly-budget-planning",
  "/savings-goals",
  "/financial-analytics",
  "/multi-currency-management",
]);

function getTrustedDestinationHosts(): Set<string> {
  const hosts = new Set<string>([
    "saviora.app",
    "cloud.saviora.app",
    "play.google.com",
  ]);
  const extra = process.env.REDIRECT_ALLOWED_EXTERNAL_HOSTS || "";
  for (const h of extra.split(",")) {
    const clean = h.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (clean) hosts.add(clean);
  }
  return hosts;
}

/**
 * Normalizes a pathname:
 * - ensures leading slash
 * - collapses duplicate slashes
 * - strips trailing slash (except root "/")
 * - encodes international characters consistently via URL API
 */
export function normalizePathSegment(rawPathname: string): string {
  const collapsed = rawPathname.replace(/\/{2,}/g, "/");
  const withLeading = collapsed.startsWith("/") ? collapsed : `/${collapsed}`;
  // Parse through URL to properly normalize international/UTF-8 characters
  const url = new URL(withLeading, PRIMARY_ORIGIN);
  let pathname = url.pathname.replace(/\/{2,}/g, "/");
  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }
  return pathname;
}

export interface NormalizedSourceResult {
  valid: boolean;
  sourceHost: AllowedSourceHost;
  sourcePath: string;
  error?: string;
  warning?: string;
}

/**
 * Validates and normalizes a Source URL (relative path or full Saviora URL).
 */
export function normalizeSourceInput(
  rawInput: string,
  explicitHost?: string
): NormalizedSourceResult {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) {
    return {
      valid: false,
      sourceHost: "*",
      sourcePath: "",
      error: "Source URL is required.",
    };
  }

  if (/[\r\n\t]/.test(trimmed) || /\s/.test(trimmed)) {
    return {
      valid: false,
      sourceHost: "*",
      sourcePath: "",
      error: "Source URL cannot contain spaces or line breaks.",
    };
  }

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return {
      valid: false,
      sourceHost: "*",
      sourcePath: "",
      error: "Unsupported URL scheme in Source URL.",
    };
  }

  let resolvedHost: AllowedSourceHost = "*";
  if (explicitHost && ALLOWED_SOURCE_HOSTS.includes(explicitHost as AllowedSourceHost)) {
    resolvedHost = explicitHost === "saviora.app" ? "*" : (explicitHost as AllowedSourceHost);
  }

  let pathnameAndSearch = "";

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return {
        valid: false,
        sourceHost: "*",
        sourcePath: "",
        error: "Invalid Source URL format.",
      };
    }

    const host = parsed.hostname.toLowerCase();
    if (host === "saviora.app" || host === "localhost" || host === "127.0.0.1") {
      resolvedHost = explicitHost === "dashboard.saviora.app" || explicitHost === "www.saviora.app"
        ? (explicitHost as AllowedSourceHost)
        : "*";
    } else if (host === "dashboard.saviora.app" || host === "www.saviora.app") {
      resolvedHost = host;
    } else {
      return {
        valid: false,
        sourceHost: "*",
        sourcePath: "",
        error: `Source URL domain "${host}" is not a Saviora domain. Use a relative path (e.g. /old-page) or a saviora.app / dashboard.saviora.app URL.`,
      };
    }

    const normPath = normalizePathSegment(parsed.pathname);
    pathnameAndSearch = parsed.search ? `${normPath}${parsed.search}` : normPath;
  } else {
    if (trimmed.startsWith("//")) {
      return {
        valid: false,
        sourceHost: "*",
        sourcePath: "",
        error: "Protocol-relative URLs (//...) are not allowed.",
      };
    }
    if (!trimmed.startsWith("/")) {
      return {
        valid: false,
        sourceHost: "*",
        sourcePath: "",
        error: "Relative Source URL must start with '/' (for example: /old-free-tools).",
      };
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed, PRIMARY_ORIGIN);
    } catch {
      return {
        valid: false,
        sourceHost: "*",
        sourcePath: "",
        error: "Invalid Source URL path.",
      };
    }

    const normPath = normalizePathSegment(parsed.pathname);
    pathnameAndSearch = parsed.search ? `${normPath}${parsed.search}` : normPath;
  }

  // Strip fragment if provided
  const cleanPathOnly = pathnameAndSearch.split("?")[0];

  // Protect admin/API/system endpoints on primary host
  if (
    resolvedHost === "*" &&
    PROTECTED_SYSTEM_PREFIXES.some(
      (prefix) => cleanPathOnly === prefix || cleanPathOnly.startsWith(`${prefix}/`)
    )
  ) {
    return {
      valid: false,
      sourceHost: resolvedHost,
      sourcePath: pathnameAndSearch,
      error: `Cannot create a redirect for protected system path "${cleanPathOnly}".`,
    };
  }

  let warning: string | undefined;
  if (resolvedHost === "*" && KNOWN_LIVE_PRODUCTION_PATHS.has(cleanPathOnly)) {
    warning = `Warning: "${cleanPathOnly}" is a live Saviora production page. Double-check before activating this redirect.`;
  }

  return {
    valid: true,
    sourceHost: resolvedHost,
    sourcePath: pathnameAndSearch,
    warning,
  };
}

export interface NormalizedDestinationResult {
  valid: boolean;
  destinationUrl: string;
  canonicalComparablePath?: string; // normalized path when targeting saviora.app
  error?: string;
}

/**
 * Validates Destination URL and prevents open redirects to untrusted external domains.
 */
export function normalizeDestinationInput(
  rawInput: string,
  redirectType: number
): NormalizedDestinationResult {
  const trimmed = (rawInput || "").trim();

  // 410 Gone does not require a destination URL
  if (redirectType === 410) {
    return {
      valid: true,
      destinationUrl: "",
    };
  }

  if (!trimmed) {
    return {
      valid: false,
      destinationUrl: "",
      error: "Destination URL is required for 301 and 302 redirects.",
    };
  }

  if (/[\r\n\t]/.test(trimmed) || /\s/.test(trimmed)) {
    return {
      valid: false,
      destinationUrl: "",
      error: "Destination URL cannot contain spaces or line breaks.",
    };
  }

  if (/^(javascript|data|vbscript|file):/i.test(trimmed) || trimmed.startsWith("//")) {
    return {
      valid: false,
      destinationUrl: "",
      error: "Unsafe or unsupported destination URL.",
    };
  }

  if (trimmed.startsWith("/")) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed, PRIMARY_ORIGIN);
    } catch {
      return {
        valid: false,
        destinationUrl: "",
        error: "Invalid relative Destination URL.",
      };
    }

    const normPath = normalizePathSegment(parsed.pathname);
    const exactDest = `${normPath}${parsed.search}${parsed.hash}`;
    return {
      valid: true,
      destinationUrl: exactDest,
      canonicalComparablePath: `${normPath}${parsed.search}`,
    };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return {
        valid: false,
        destinationUrl: "",
        error: "Invalid absolute Destination URL.",
      };
    }

    const host = parsed.hostname.toLowerCase();
    const trustedHosts = getTrustedDestinationHosts();
    if (!trustedHosts.has(host)) {
      return {
        valid: false,
        destinationUrl: "",
        error: `External redirects to "${host}" are blocked to prevent open redirects. Allowed hosts: ${Array.from(trustedHosts).join(", ")}.`,
      };
    }

    const normPath = normalizePathSegment(parsed.pathname);
    const rebuilt = `${parsed.protocol}//${parsed.host}${normPath}${parsed.search}${parsed.hash}`;
    return {
      valid: true,
      destinationUrl: rebuilt,
      canonicalComparablePath:
        host === PRIMARY_DOMAIN ? `${normPath}${parsed.search}` : undefined,
    };
  }

  return {
    valid: false,
    destinationUrl: "",
    error: "Destination URL must be a relative path starting with '/' or a full https:// URL.",
  };
}

export interface RedirectGraphNode {
  id: string;
  sourceHost: string;
  sourcePath: string;
  destinationUrl: string;
  redirectType: number;
  status: string;
}

/**
 * Checks for:
 * 1. Self-redirect loop (source === destination on same host)
 * 2. Circular multi-hop redirect chain (A -> B -> ... -> A)
 * 3. Non-circular redirect chain warning (A -> B -> C)
 */
export function detectLoopsAndChains(
  candidate: {
    id?: string;
    sourceHost: string;
    sourcePath: string;
    destinationUrl: string;
    redirectType: number;
  },
  existingRules: RedirectGraphNode[]
): { error?: string; warning?: string } {
  if (candidate.redirectType === 410) {
    return {};
  }

  const resolveNodeKey = (host: string, rawDest: string): string | null => {
    if (!rawDest) return null;
    if (rawDest.startsWith("/")) {
      const parsed = new URL(rawDest, PRIMARY_ORIGIN);
      const normPath = normalizePathSegment(parsed.pathname);
      const destHost = host === "dashboard.saviora.app" || host === "www.saviora.app" ? "*" : host;
      return `${destHost}|${normPath}${parsed.search}`;
    }
    try {
      const parsed = new URL(rawDest);
      const h = parsed.hostname.toLowerCase();
      if (h === PRIMARY_DOMAIN) {
        const normPath = normalizePathSegment(parsed.pathname);
        return `*|${normPath}${parsed.search}`;
      }
      if (h === "dashboard.saviora.app" || h === "www.saviora.app") {
        const normPath = normalizePathSegment(parsed.pathname);
        return `${h}|${normPath}${parsed.search}`;
      }
    } catch {}
    return null;
  };

  const candidateKey = `${candidate.sourceHost}|${candidate.sourcePath}`;
  const firstHopKey = resolveNodeKey(candidate.sourceHost, candidate.destinationUrl);

  // 1. Direct self-redirect loop
  if (firstHopKey && firstHopKey === candidateKey) {
    return {
      error: "Redirect loop detected: Source URL and Destination URL resolve to the exact same path.",
    };
  }

  // Build adjacency map from existing rules (excluding current edited rule id)
  const adjacency = new Map<string, RedirectGraphNode>();
  for (const r of existingRules) {
    if (candidate.id && r.id === candidate.id) continue;
    if (r.redirectType === 410) continue;
    adjacency.set(`${r.sourceHost}|${r.sourcePath}`, r);
  }

  // 2. Walk forward to detect circular chains (A -> B -> C -> A) or multi-hop chains
  let warning: string | undefined;
  if (firstHopKey) {
    const visited = new Set<string>([candidateKey]);
    const trail: string[] = [candidate.sourcePath];
    let currentKey: string | null = firstHopKey;
    let hops = 0;

    while (currentKey && hops < 15) {
      if (visited.has(currentKey)) {
        return {
          error: `Circular redirect chain detected: ${trail.join(" → ")} → ${currentKey.split("|")[1]}.`,
        };
      }
      visited.add(currentKey);
      const nextRule = adjacency.get(currentKey);
      if (!nextRule) break;

      trail.push(nextRule.sourcePath);
      hops += 1;
      currentKey = resolveNodeKey(nextRule.sourceHost, nextRule.destinationUrl);
      if (currentKey === candidateKey) {
        return {
          error: `Circular redirect chain detected: ${trail.join(" → ")} → ${candidate.sourcePath}.`,
        };
      }
    }

    if (hops > 0) {
      const terminalRule = adjacency.get(firstHopKey);
      warning = `Redirect chain detected: "${firstHopKey.split("|")[1]}" already redirects to "${terminalRule?.destinationUrl}". For best SEO, point directly to the final destination.`;
    }
  }

  // 3. Check if another existing rule points into this new source path
  if (!warning) {
    for (const r of existingRules) {
      if (candidate.id && r.id === candidate.id) continue;
      if (r.redirectType === 410) continue;
      const targetKey = resolveNodeKey(r.sourceHost, r.destinationUrl);
      if (targetKey === candidateKey) {
        warning = `Existing redirect "${r.sourcePath}" points to "${candidate.sourcePath}", which will create a 2-hop redirect chain.`;
        break;
      }
    }
  }

  return { warning };
}

/**
 * Builds the exact final HTTP Location URL for an incoming request and matching redirect rule.
 */
export function buildFinalRedirectLocation(
  rule: { destinationUrl: string; preserveQuery: boolean },
  requestOrigin: string,
  incomingSearch: string
): string {
  const isAbsolute = /^https?:\/\//i.test(rule.destinationUrl);
  const baseOrigin =
    requestOrigin.includes("dashboard.saviora.app") ||
    requestOrigin.includes("www.saviora.app")
      ? PRIMARY_ORIGIN
      : requestOrigin;

  const targetUrl = isAbsolute
    ? new URL(rule.destinationUrl)
    : new URL(rule.destinationUrl, baseOrigin);

  if (rule.preserveQuery && incomingSearch && incomingSearch.length > 1) {
    const incomingParams = new URLSearchParams(incomingSearch);
    incomingParams.forEach((value, key) => {
      if (!targetUrl.searchParams.has(key)) {
        targetUrl.searchParams.append(key, value);
      }
    });
  }

  return targetUrl.toString();
}
