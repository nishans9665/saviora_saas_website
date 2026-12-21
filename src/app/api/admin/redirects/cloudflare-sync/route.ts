import { NextResponse } from "next/server";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { pushRedirectsToCloudflareKv } from "@/lib/redirects/cloudflare";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const { admin, authorized } = await verifyAdminPermission("settings:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await pushRedirectsToCloudflareKv();

    if (result.synced) {
      await logAuditEvent({
        adminUserId: admin.id,
        action: "SYNC_CLOUDFLARE_REDIRECTS",
        entityType: "UrlRedirect",
        details: { syncedRulesCount: result.count },
      });
    }

    return NextResponse.json(result, { status: result.synced ? 200 : 200 });
  } catch (error) {
    console.error("POST /api/admin/redirects/cloudflare-sync error:", error);
    return NextResponse.json(
      { error: "Failed to sync redirects to Cloudflare KV." },
      { status: 500 }
    );
  }
}
