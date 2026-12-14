import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePath } from "next/cache";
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
    const existing = await prisma.helpCategory.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    const body = await request.json();
    const { name, slug, description, icon, displayOrder, isActive } = body;

    let cleanSlug = existing.slug;
    if (slug !== undefined && slug !== existing.slug) {
      cleanSlug = slugifyHelp(slug);
      if (!cleanSlug) {
        return NextResponse.json({ error: "Invalid slug." }, { status: 400 });
      }
      const dup = await prisma.helpCategory.findFirst({
        where: { slug: cleanSlug, NOT: { id } },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { error: "Another category already uses this slug." },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.helpCategory.update({
      where: { id },
      data: {
        name: name !== undefined ? name.trim().slice(0, 120) : undefined,
        slug: cleanSlug.slice(0, 120),
        description: description !== undefined ? description?.trim() || null : undefined,
        icon: icon !== undefined ? icon?.trim().slice(0, 255) || "BookOpen" : undefined,
        displayOrder:
          typeof displayOrder === "number" && Number.isFinite(displayOrder)
            ? displayOrder
            : undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : undefined,
      },
    });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "UPDATE_HELP_CATEGORY",
      entityType: "HelpCategory",
      entityId: id,
      details: { name: updated.name, slug: updated.slug, isActive: updated.isActive },
    });

    try {
      revalidatePath("/help");
      revalidatePath(`/help/category/${existing.slug}`);
      revalidatePath(`/help/category/${updated.slug}`);
      revalidatePath("/sitemap.xml");
    } catch {}

    return NextResponse.json({ success: true, category: updated });
  } catch (error) {
    console.error("PUT /api/admin/help/categories/[id] error:", error);
    return NextResponse.json({ error: "Failed to update category." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("categories:manage");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const category = await prisma.helpCategory.findUnique({
      where: { id },
      include: { _count: { select: { articles: true } } },
    });
    if (!category) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const reassignTo = searchParams.get("reassignTo")?.trim() || "";

    if (category._count.articles > 0) {
      if (!reassignTo) {
        return NextResponse.json(
          {
            error: `Cannot delete "${category.name}" because it contains ${category._count.articles} article(s). Reassign them to another category first.`,
            articleCount: category._count.articles,
          },
          { status: 409 }
        );
      }
      if (reassignTo === id) {
        return NextResponse.json(
          { error: "Cannot reassign articles to the same category being deleted." },
          { status: 400 }
        );
      }

      const target = await prisma.helpCategory.findUnique({
        where: { id: reassignTo },
        select: { id: true, slug: true },
      });
      if (!target) {
        return NextResponse.json(
          { error: "Target reassignment category does not exist." },
          { status: 400 }
        );
      }

      await prisma.$transaction([
        prisma.helpArticle.updateMany({
          where: { categoryId: id },
          data: { categoryId: target.id },
        }),
        prisma.helpCategory.delete({ where: { id } }),
      ]);
    } else {
      await prisma.helpCategory.delete({ where: { id } });
    }

    await logAuditEvent({
      adminUserId: admin.id,
      action: "DELETE_HELP_CATEGORY",
      entityType: "HelpCategory",
      entityId: id,
      details: { name: category.name, reassignedTo: reassignTo || null },
    });

    try {
      revalidatePath("/help");
      revalidatePath(`/help/category/${category.slug}`);
      revalidatePath("/sitemap.xml");
    } catch {}

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/help/categories/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete category." }, { status: 500 });
  }
}
