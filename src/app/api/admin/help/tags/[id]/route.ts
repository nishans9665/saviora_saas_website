import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { slugifyHelp } from "@/lib/help/helpers";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("categories:manage");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.helpTag.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });
    }

    const body = await request.json();
    const { name, slug } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Tag name is required." }, { status: 400 });
    }

    const cleanSlug = slugifyHelp(slug || name);
    if (!cleanSlug) {
      return NextResponse.json({ error: "Invalid tag slug." }, { status: 400 });
    }

    const dup = await prisma.helpTag.findFirst({
      where: { slug: cleanSlug, NOT: { id } },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json(
        { error: "Another tag already uses this slug." },
        { status: 409 }
      );
    }

    const tag = await prisma.helpTag.update({
      where: { id },
      data: {
        name: name.trim().slice(0, 100),
        slug: cleanSlug.slice(0, 100),
      },
    });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "UPDATE_HELP_TAG",
      entityType: "HelpTag",
      entityId: id,
      details: { name: tag.name, slug: tag.slug },
    });

    return NextResponse.json({ success: true, tag });
  } catch (error) {
    console.error("PUT /api/admin/help/tags/[id] error:", error);
    return NextResponse.json({ error: "Failed to update tag." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("categories:manage");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const tag = await prisma.helpTag.findUnique({ where: { id } });
    if (!tag) {
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });
    }

    await prisma.helpTag.delete({ where: { id } });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "DELETE_HELP_TAG",
      entityType: "HelpTag",
      entityId: id,
      details: { name: tag.name },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/help/tags/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete tag." }, { status: 500 });
  }
}
