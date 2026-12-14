import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("blog:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const source = await prisma.helpArticle.findUnique({
      where: { id },
      include: { tags: true },
    });
    if (!source) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    let copySlug = `${source.slug}-copy`;
    let suffix = 2;
    while (
      await prisma.helpArticle.findUnique({
        where: { slug: copySlug },
        select: { id: true },
      })
    ) {
      copySlug = `${source.slug}-copy-${suffix}`;
      suffix += 1;
    }

    const duplicated = await prisma.helpArticle.create({
      data: {
        categoryId: source.categoryId,
        authorId: admin.id,
        title: `${source.title} (Copy)`.slice(0, 255),
        slug: copySlug.slice(0, 255),
        excerpt: source.excerpt,
        content: source.content,
        featuredImage: source.featuredImage,
        imageAlt: source.imageAlt,
        status: "DRAFT",
        isFeatured: false,
        metaTitle: source.metaTitle,
        metaDescription: source.metaDescription,
        canonicalUrl: null,
        ogTitle: source.ogTitle,
        ogDescription: source.ogDescription,
        ogImage: source.ogImage,
        readingTime: source.readingTime,
        publishedAt: null,
        scheduledAt: null,
        tags:
          source.tags.length > 0
            ? {
                create: source.tags.map((t) => ({
                  tag: { connect: { id: t.tagId } },
                })),
              }
            : undefined,
      },
    });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "DUPLICATE_HELP_ARTICLE",
      entityType: "HelpArticle",
      entityId: duplicated.id,
      details: { sourceId: source.id, slug: duplicated.slug },
    });

    return NextResponse.json({ success: true, article: duplicated }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/help/articles/[id]/duplicate error:", error);
    return NextResponse.json({ error: "Failed to duplicate article." }, { status: 500 });
  }
}
