import { prisma } from "@/lib/prisma";
import { normalizePathSegment } from "./validation";

export interface CachedRedirectRule {
  id: string;
  sourceHost: string;
  sourcePath: string;
  destinationUrl: string;
  redirectType: number;
  preserveQuery: boolean;
}

interface RedirectCacheStore {
  rulesMap: Map<string, CachedRedirectRule>;
  expiresAt: number;
  loadingPromise: Promise<Map<string, CachedRedirectRule>> | null;
}

const CACHE_TTL_MS = 30_000;

const globalForRedirects = globalThis as unknown as {
  __savioraRedirectCache?: RedirectCacheStore;
};

function getStore(): RedirectCacheStore {
  if (!globalForRedirects.__savioraRedirectCache) {
    globalForRedirects.__savioraRedirectCache = {
      rulesMap: new Map(),
      expiresAt: 0,
      loadingPromise: null,
    };
  }
  return globalForRedirects.__savioraRedirectCache;
}

export function invalidateRedirectCache(): void {
  const store = getStore();
  store.rulesMap.clear();
  store.expiresAt = 0;
  store.loadingPromise = null;
}

async function fetchActiveRowsSafe(): Promise<CachedRedirectRule[]> {
  const delegate = (prisma as unknown as Record<string, any>).urlRedirect;
  if (delegate && typeof delegate.findMany === "function") {
    return await prisma.urlRedirect.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        sourceHost: true,
        sourcePath: true,
        destinationUrl: true,
        redirectType: true,
        preserveQuery: true,
      },
    });
  }

  // Fallback for already-running dev server before restart: safe parameterized SQL on same Prisma pool
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      sourceHost: string;
      sourcePath: string;
      destinationUrl: string;
      redirectType: number;
      preserveQuery: number | boolean;
    }>
  >`SELECT id, source_host AS sourceHost, source_path AS sourcePath, destination_url AS destinationUrl, redirect_type AS redirectType, preserve_query AS preserveQuery FROM url_redirects WHERE status = 'ACTIVE'`;

  return rows.map((r) => ({
    id: r.id,
    sourceHost: r.sourceHost,
    sourcePath: r.sourcePath,
    destinationUrl: r.destinationUrl,
    redirectType: Number(r.redirectType),
    preserveQuery: Boolean(r.preserveQuery),
  }));
}

async function loadActiveRulesMap(): Promise<Map<string, CachedRedirectRule>> {
  const store = getStore();
  const now = Date.now();

  if (store.expiresAt > now) {
    return store.rulesMap;
  }

  if (store.loadingPromise) {
    return store.loadingPromise;
  }

  store.loadingPromise = (async () => {
    try {
      const rows = await fetchActiveRowsSafe();
      const nextMap = new Map<string, CachedRedirectRule>();
      for (const row of rows) {
        nextMap.set(`${row.sourceHost}|${row.sourcePath}`, row);
      }
      store.rulesMap = nextMap;
      store.expiresAt = Date.now() + CACHE_TTL_MS;
      return nextMap;
    } catch (err) {
      console.error("Failed to load active URL redirects:", err);
      store.expiresAt = Date.now() + 5_000;
      return store.rulesMap;
    } finally {
      store.loadingPromise = null;
    }
  })();

  return store.loadingPromise;
}

export async function findActiveRedirect(
  normalizedHost: string,
  rawPathname: string,
  rawSearch: string
): Promise<CachedRedirectRule | null> {
  try {
    const map = await loadActiveRulesMap();
    if (map.size === 0) return null;

    const normPath = normalizePathSegment(rawPathname);
    const pathWithSearch = rawSearch ? `${normPath}${rawSearch}` : normPath;

    const candidates: string[] = [];

    if (normalizedHost) {
      if (rawSearch) candidates.push(`${normalizedHost}|${pathWithSearch}`);
      candidates.push(`${normalizedHost}|${normPath}`);
    }

    const isPrimaryOrLocal =
      !normalizedHost ||
      normalizedHost === "saviora.app" ||
      normalizedHost === "localhost" ||
      normalizedHost === "127.0.0.1";

    if (isPrimaryOrLocal) {
      if (rawSearch) candidates.push(`*|${pathWithSearch}`);
      candidates.push(`*|${normPath}`);
    }

    for (const key of candidates) {
      const match = map.get(key);
      if (match) {
        const delegate = (prisma as unknown as Record<string, any>).urlRedirect;
        if (delegate && typeof delegate.update === "function") {
          prisma.urlRedirect
            .update({
              where: { id: match.id },
              data: { hitCount: { increment: 1 } },
            })
            .catch(() => {});
        }
        return match;
      }
    }

    return null;
  } catch (err) {
    console.error("findActiveRedirect error:", err);
    return null;
  }
}
