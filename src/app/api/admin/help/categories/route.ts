import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { slugifyHelp } from "@/lib/help/helpers";

export async function GET() {
  try {
    const { authorized } = await verifyAdminPermission("blog:read");
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const categories = await prisma.helpCategory.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { articles: true } },
      },
    });

    return NextResponse.json({ categories });
  } catch (error) {
    console.error("GET /api/admin/help/categories error:", error);
    return NextResponse.json({ error: "Failed to fetch help categories." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { admin, authorized } = await verifyAdminPermission("categories:manage");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, slug, description, icon, displayOrder, isActive } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Category name is required." }, { status: 400 });
    }

    const cleanSlug = slugifyHelp(slug || name);
    if (!cleanSlug) {
      return NextResponse.json({ error: "Invalid category slug." }, { status: 400 });
    }

    const existing = await prisma.helpCategory.findUnique({
      where: { slug: cleanSlug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A Help Center category with this slug already exists." },
        { status: 409 }
      );
    }

    const category = await prisma.helpCategory.create({
      data: {
        name: name.trim().slice(0, 120),
        slug: cleanSlug.slice(0, 120),
        description: description?.trim() || null,
        icon: icon?.trim().slice(0, 255) || "BookOpen",
        displayOrder:
          typeof displayOrder === "number" && Number.isFinite(displayOrder)
            ? displayOrder
            : 0,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      },
    });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "CREATE_HELP_CATEGORY",
      entityType: "HelpCategory",
      entityId: category.id,
      details: { name: category.name, slug: category.slug },
    });

    try {
      revalidatePath("/help");
      revalidatePath("/sitemap.xml");
    } catch {}

    return NextResponse.json({ success: true, category }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/help/categories error:", error);
    return NextResponse.json({ error: "Failed to create category." }, { status: 500 });
  }
}
