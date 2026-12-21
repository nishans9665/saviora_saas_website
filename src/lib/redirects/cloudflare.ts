import { prisma } from "@/lib/prisma";
import { PRIMARY_ORIGIN } from "./validation";

export interface EdgeManifestRule {
  sourceHost: string;
  sourcePath: string;
  destinationUrl: string;
  redirectType: number;
  preserveQuery: boolean;
}

export async function buildEdgeRedirectManifest(): Promise<{
  generatedAt: string;
  primaryOrigin: string;
  count: number;
  rules: EdgeManifestRule[];
}> {
  const rows = await prisma.urlRedirect.findMany({
    where: { status: "ACTIVE" },
    orderBy: [{ sourceHost: "asc" }, { sourcePath: "asc" }],
    select: {
      sourceHost: true,
      sourcePath: true,
      destinationUrl: true,
      redirectType: true,
      preserveQuery: true,
    },
  });

  return {
    generatedAt: new Date().toISOString(),
    primaryOrigin: PRIMARY_ORIGIN,
    count: rows.length,
    rules: rows,
  };
}

/**
 * Generates a Cloudflare Bulk Redirect CSV (Source URL, Target URL, Status Code, Preserve Query String, Include Subdomains, Subpath Matching, Preserve Path Suffix).
 */
export function buildCloudflareBulkRedirectCsv(rules: EdgeManifestRule[]): string {
  const lines: string[] = [];
  for (const r of rules) {
    // Cloudflare Bulk Redirects support 301/302/307/308 (410 Gone is handled by the Cloudflare Worker)
    if (r.redirectType !== 301 && r.redirectType !== 302) continue;
    const host = r.sourceHost === "*" ? "saviora.app" : r.sourceHost;
    const sourceUrl = `https://${host}${r.sourcePath}`;
    const targetUrl = /^https?:\/\//i.test(r.destinationUrl)
      ? r.destinationUrl
      : `${PRIMARY_ORIGIN}${r.destinationUrl}`;
    const preserveQuery = r.preserveQuery ? "TRUE" : "FALSE";
    // Format: source_url,target_url,status_code,preserve_query_string,include_subdomains,subpath_matching,preserve_path_suffix
    const csvEscape = (v: string) =>
      v.includes(",") || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v;
    lines.push(
      [
        csvEscape(sourceUrl),
        csvEscape(targetUrl),
        String(r.redirectType),
        preserveQuery,
        "FALSE",
        "FALSE",
        "FALSE",
      ].join(",")
    );
  }
  return lines.join("\n");
}

export function isCloudflareKvConfigured(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_API_TOKEN &&
      process.env.CLOUDFLARE_ACCOUNT_ID &&
      process.env.CLOUDFLARE_KV_NAMESPACE_ID
  );
}

/**
 * Pushes the active redirect manifest directly to Cloudflare Workers KV when credentials are configured.
 */
export async function pushRedirectsToCloudflareKv(): Promise<{
  synced: boolean;
  configured: boolean;
  count: number;
  error?: string;
}> {
  const manifest = await buildEdgeRedirectManifest();
  if (!isCloudflareKvConfigured()) {
    return {
      synced: false,
      configured: false,
      count: manifest.count,
      error:
        "Cloudflare KV environment variables (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_KV_NAMESPACE_ID) are not configured.",
    };
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!;
  const namespaceId = process.env.CLOUDFLARE_KV_NAMESPACE_ID!;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN!;

  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${namespaceId}/values/redirects_manifest`;

  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(manifest),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        synced: false,
        configured: true,
        count: manifest.count,
        error: `Cloudflare KV API returned HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }

    return {
      synced: true,
      configured: true,
      count: manifest.count,
    };
  } catch (err: any) {
    return {
      synced: false,
      configured: true,
      count: manifest.count,
      error: err?.message || "Failed to reach Cloudflare KV API.",
    };
  }
}
