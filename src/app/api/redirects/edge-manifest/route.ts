import { NextResponse } from "next/server";
import { verifyAdminPermission } from "@/lib/auth/session";
import {
  buildCloudflareBulkRedirectCsv,
  buildEdgeRedirectManifest,
} from "@/lib/redirects/cloudflare";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const edgeToken = process.env.REDIRECT_EDGE_TOKEN;
    const authHeader = request.headers.get("authorization");

    let authorized = false;
    if (edgeToken && authHeader === `Bearer ${edgeToken}`) {
      authorized = true;
    } else {
      const adminCheck = await verifyAdminPermission("settings:read").catch(() => ({
        authorized: false,
      }));
      authorized = adminCheck.authorized;
    }

    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const manifest = await buildEdgeRedirectManifest();
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");

    if (format === "cloudflare-csv") {
      const csv = buildCloudflareBulkRedirectCsv(manifest.rules);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="saviora-cloudflare-redirects.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json(manifest, {
      headers: {
        "Cache-Control": "public, max-age=30",
      },
    });
  } catch (error) {
    console.error("GET /api/redirects/edge-manifest error:", error);
    return NextResponse.json(
      { error: "Failed to build redirect edge manifest." },
      { status: 500 }
    );
  }
}
