import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { invalidateRedirectCache } from "@/lib/redirects/cache";
import {
  detectLoopsAndChains,
  normalizeDestinationInput,
  normalizeSourceInput,
} from "@/lib/redirects/validation";
import {
  isCloudflareKvConfigured,
  pushRedirectsToCloudflareKv,
} from "@/lib/redirects/cloudflare";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { authorized } = await verifyAdminPermission("settings:read");
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "ALL";
    const typeParam = searchParams.get("type") || "ALL";
    const hostParam = searchParams.get("host") || "ALL";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "15", 10) || 15));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { sourcePath: { contains: search } },
        { destinationUrl: { contains: search } },
        { sourceHost: { contains: search } },
        { notes: { contains: search } },
      ];
    }
    if (status === "ACTIVE" || status === "DISABLED") {
      where.status = status;
    }
    if (typeParam === "301" || typeParam === "302" || typeParam === "410") {
      where.redirectType = parseInt(typeParam, 10);
    }
    if (hostParam !== "ALL") {
      where.sourceHost = hostParam;
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [redirects, totalFiltered, totalCount, activeCount, disabledCount, recentCount] =
      await Promise.all([
        prisma.urlRedirect.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ updatedAt: "desc" }],
          include: {
            createdBy: { select: { id: true, name: true, email: true } },
          },
        }),
        prisma.urlRedirect.count({ where }),
        prisma.urlRedirect.count(),
        prisma.urlRedirect.count({ where: { status: "ACTIVE" } }),
        prisma.urlRedirect.count({ where: { status: "DISABLED" } }),
        prisma.urlRedirect.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      ]);

    return NextResponse.json({
      redirects,
      summary: {
        total: totalCount,
        active: activeCount,
        disabled: disabledCount,
        recent: recentCount,
      },
      pagination: {
        page,
        limit,
        total: totalFiltered,
        totalPages: Math.ceil(totalFiltered / limit),
      },
      cloudflareConfigured: isCloudflareKvConfigured(),
    });
  } catch (error) {
    console.error("GET /api/admin/redirects error:", error);
    return NextResponse.json(
      { error: "Failed to load URL redirects." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { admin, authorized } = await verifyAdminPermission("settings:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const redirectType = [301, 302, 410].includes(Number(body.redirectType))
      ? Number(body.redirectType)
      : 301;
    const status = body.status === "DISABLED" ? "DISABLED" : "ACTIVE";
    const preserveQuery = Boolean(body.preserveQuery);
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) || null : null;

    // 1. Validate & normalize Source URL
    const sourceCheck = normalizeSourceInput(
      String(body.sourceUrl || body.sourcePath || ""),
      typeof body.sourceHost === "string" ? body.sourceHost : undefined
    );
    if (!sourceCheck.valid) {
      return NextResponse.json({ error: sourceCheck.error }, { status: 400 });
    }

    // 2. Validate & normalize Destination URL
    const destCheck = normalizeDestinationInput(
      String(body.destinationUrl || ""),
      redirectType
    );
    if (!destCheck.valid) {
      return NextResponse.json({ error: destCheck.error }, { status: 400 });
    }

    // 3. Check duplicate conflict
    const duplicate = await prisma.urlRedirect.findUnique({
      where: {
        sourceHost_sourcePath: {
          sourceHost: sourceCheck.sourceHost,
          sourcePath: sourceCheck.sourcePath,
        },
      },
      select: { id: true, destinationUrl: true, redirectType: true },
    });

    if (duplicate) {
      const hostPrefix =
        sourceCheck.sourceHost === "*" ? "saviora.app" : sourceCheck.sourceHost;
      return NextResponse.json(
        {
          error: `A redirect rule for "${hostPrefix}${sourceCheck.sourcePath}" already exists (currently pointing to "${duplicate.destinationUrl || "410 Gone"}"). Edit the existing rule instead.`,
        },
        { status: 409 }
      );
    }

    // 4. Loop and redirect chain validation against existing rules
    const existingRules = await prisma.urlRedirect.findMany({
      select: {
        id: true,
        sourceHost: true,
        sourcePath: true,
        destinationUrl: true,
        redirectType: true,
        status: true,
      },
    });

    const graphCheck = detectLoopsAndChains(
      {
        sourceHost: sourceCheck.sourceHost,
        sourcePath: sourceCheck.sourcePath,
        destinationUrl: destCheck.destinationUrl,
        redirectType,
      },
      existingRules
    );

    if (graphCheck.error) {
      return NextResponse.json({ error: graphCheck.error }, { status: 400 });
    }

    const created = await prisma.urlRedirect.create({
      data: {
        sourceHost: sourceCheck.sourceHost,
        sourcePath: sourceCheck.sourcePath,
        destinationUrl: destCheck.destinationUrl,
        redirectType,
        status,
        preserveQuery,
        notes,
        createdById: admin.id,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    // Immediately invalidate in-memory redirect cache
    invalidateRedirectCache();

    // Optional async Cloudflare KV sync if configured
    if (isCloudflareKvConfigured()) {
      pushRedirectsToCloudflareKv().catch(() => {});
    }

    await logAuditEvent({
      adminUserId: admin.id,
      action: "CREATE_URL_REDIRECT",
      entityType: "UrlRedirect",
      entityId: created.id,
      details: {
        sourceHost: created.sourceHost,
        sourcePath: created.sourcePath,
        destinationUrl: created.destinationUrl,
        redirectType: created.redirectType,
        status: created.status,
        preserveQuery: created.preserveQuery,
      },
    });

    const warnings = [sourceCheck.warning, graphCheck.warning].filter(Boolean);

    return NextResponse.json(
      { success: true, redirect: created, warnings },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "A redirect rule for this source URL already exists." },
        { status: 409 }
      );
    }
    console.error("POST /api/admin/redirects error:", error);
    return NextResponse.json(
      { error: "Failed to create URL redirect." },
      { status: 500 }
    );
  }
}
