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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { authorized } = await verifyAdminPermission("settings:read");
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const rule = await prisma.urlRedirect.findUnique({
      where: { id },
      include: { createdBy: { select: { id: true, name: true, email: true } } },
    });
    if (!rule) {
      return NextResponse.json({ error: "Redirect not found." }, { status: 404 });
    }
    return NextResponse.json({ redirect: rule });
  } catch (error) {
    console.error("GET /api/admin/redirects/[id] error:", error);
    return NextResponse.json({ error: "Failed to load redirect." }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("settings:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.urlRedirect.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Redirect rule not found." }, { status: 404 });
    }

    const body = await request.json();

    const redirectType =
      body.redirectType !== undefined && [301, 302, 410].includes(Number(body.redirectType))
        ? Number(body.redirectType)
        : existing.redirectType;

    const status =
      body.status === "ACTIVE" || body.status === "DISABLED"
        ? body.status
        : existing.status;

    const preserveQuery =
      body.preserveQuery !== undefined
        ? Boolean(body.preserveQuery)
        : existing.preserveQuery;

    const notes =
      body.notes !== undefined
        ? typeof body.notes === "string"
          ? body.notes.trim().slice(0, 500) || null
          : null
        : existing.notes;

    const rawSource =
      body.sourceUrl !== undefined || body.sourcePath !== undefined
        ? String(body.sourceUrl ?? body.sourcePath ?? "")
        : existing.sourcePath;
    const rawHost =
      body.sourceHost !== undefined ? String(body.sourceHost) : existing.sourceHost;

    const sourceCheck = normalizeSourceInput(rawSource, rawHost);
    if (!sourceCheck.valid) {
      return NextResponse.json({ error: sourceCheck.error }, { status: 400 });
    }

    const rawDest =
      body.destinationUrl !== undefined
        ? String(body.destinationUrl)
        : existing.destinationUrl;
    const destCheck = normalizeDestinationInput(rawDest, redirectType);
    if (!destCheck.valid) {
      return NextResponse.json({ error: destCheck.error }, { status: 400 });
    }

    // Check duplicate conflict excluding self
    const conflict = await prisma.urlRedirect.findFirst({
      where: {
        sourceHost: sourceCheck.sourceHost,
        sourcePath: sourceCheck.sourcePath,
        NOT: { id },
      },
      select: { id: true },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "Another redirect rule already exists for this Source URL." },
        { status: 409 }
      );
    }

    const allRules = await prisma.urlRedirect.findMany({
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
        id,
        sourceHost: sourceCheck.sourceHost,
        sourcePath: sourceCheck.sourcePath,
        destinationUrl: destCheck.destinationUrl,
        redirectType,
      },
      allRules
    );
    if (graphCheck.error) {
      return NextResponse.json({ error: graphCheck.error }, { status: 400 });
    }

    const updated = await prisma.urlRedirect.update({
      where: { id },
      data: {
        sourceHost: sourceCheck.sourceHost,
        sourcePath: sourceCheck.sourcePath,
        destinationUrl: destCheck.destinationUrl,
        redirectType,
        status,
        preserveQuery,
        notes,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    invalidateRedirectCache();

    if (isCloudflareKvConfigured()) {
      pushRedirectsToCloudflareKv().catch(() => {});
    }

    await logAuditEvent({
      adminUserId: admin.id,
      action: "UPDATE_URL_REDIRECT",
      entityType: "UrlRedirect",
      entityId: id,
      details: {
        sourceHost: updated.sourceHost,
        sourcePath: updated.sourcePath,
        destinationUrl: updated.destinationUrl,
        redirectType: updated.redirectType,
        status: updated.status,
      },
    });

    const warnings = [sourceCheck.warning, graphCheck.warning].filter(Boolean);

    return NextResponse.json({ success: true, redirect: updated, warnings });
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "Another redirect rule already exists for this Source URL." },
        { status: 409 }
      );
    }
    console.error("PUT /api/admin/redirects/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update URL redirect." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("settings:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.urlRedirect.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Redirect rule not found." }, { status: 404 });
    }

    await prisma.urlRedirect.delete({ where: { id } });

    invalidateRedirectCache();

    if (isCloudflareKvConfigured()) {
      pushRedirectsToCloudflareKv().catch(() => {});
    }

    await logAuditEvent({
      adminUserId: admin.id,
      action: "DELETE_URL_REDIRECT",
      entityType: "UrlRedirect",
      entityId: id,
      details: {
        sourceHost: existing.sourceHost,
        sourcePath: existing.sourcePath,
        destinationUrl: existing.destinationUrl,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/redirects/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete URL redirect." },
      { status: 500 }
    );
  }
}
