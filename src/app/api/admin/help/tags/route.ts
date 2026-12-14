import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { slugifyHelp } from "@/lib/help/helpers";

export async function GET() {
  try {
    const { authorized } = await verifyAdminPermission("blog:read");
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tags = await prisma.helpTag.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { articles: true } } },
    });

    return NextResponse.json({ tags });
  } catch (error) {
    console.error("GET /api/admin/help/tags error:", error);
    return NextResponse.json({ error: "Failed to fetch help tags." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { admin, authorized } = await verifyAdminPermission("categories:manage");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    const existing = await prisma.helpTag.findUnique({
      where: { slug: cleanSlug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A Help Center tag with this name or slug already exists." },
        { status: 409 }
      );
    }

    const tag = await prisma.helpTag.create({
      data: {
        name: name.trim().slice(0, 100),
        slug: cleanSlug.slice(0, 100),
      },
    });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "CREATE_HELP_TAG",
      entityType: "HelpTag",
      entityId: tag.id,
      details: { name: tag.name, slug: tag.slug },
    });

    return NextResponse.json({ success: true, tag }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/help/tags error:", error);
    return NextResponse.json({ error: "Failed to create tag." }, { status: 500 });
  }
}
