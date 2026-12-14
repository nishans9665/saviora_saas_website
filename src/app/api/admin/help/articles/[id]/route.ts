import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { calculateReadingTime, slugifyHelp } from "@/lib/help/helpers";
import { sanitizeHtml } from "@/lib/sanitize";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { authorized } = await verifyAdminPermission("blog:read");
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const article = await prisma.helpArticle.findUnique({
      where: { id },
      include: {
        category: true,
        tags: { include: { tag: true } },
      },
    });

    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    return NextResponse.json({ article });
  } catch (error) {
    console.error("GET /api/admin/help/articles/[id] error:", error);
    return NextResponse.json({ error: "Failed to load article." }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("blog:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.helpArticle.findUnique({
      where: { id },
      include: { category: { select: { slug: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const body = await request.json();
    const {
      title,
      slug,
      excerpt,
      content,
      categoryId,
      tagIds,
      featuredImage,
      imageAlt,
      status,
      isFeatured,
      metaTitle,
      metaDescription,
      canonicalUrl,
      ogTitle,
      ogDescription,
      ogImage,
      publishedAt,
      scheduledAt,
    } = body;

    let cleanSlug = existing.slug;
    if (slug !== undefined && slug !== existing.slug) {
      cleanSlug = slugifyHelp(slug);
      if (!cleanSlug) {
        return NextResponse.json({ error: "Invalid URL slug." }, { status: 400 });
      }
      const dup = await prisma.helpArticle.findFirst({
        where: { slug: cleanSlug, NOT: { id } },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { error: "Another help article already uses this slug." },
          { status: 409 }
        );
      }
    }

    let nextCategorySlug = existing.category.slug;
    if (categoryId !== undefined && categoryId !== existing.categoryId) {
      const cat = await prisma.helpCategory.findUnique({
        where: { id: categoryId },
        select: { id: true, slug: true },
      });
      if (!cat) {
        return NextResponse.json({ error: "Selected category does not exist." }, { status: 400 });
      }
      nextCategorySlug = cat.slug;
    }

    const validStatuses = ["DRAFT", "PUBLISHED", "SCHEDULED", "ARCHIVED"];
    const nextStatus =
      status !== undefined && validStatuses.includes(status)
        ? status
        : existing.status;

    let scheduleDate: Date | null = null;
    if (nextStatus === "SCHEDULED") {
      const rawSchedule = scheduledAt !== undefined ? scheduledAt : existing.scheduledAt;
      if (!rawSchedule) {
        return NextResponse.json(
          { error: "Please select a scheduled date and time." },
          { status: 400 }
        );
      }
      const parsed = new Date(rawSchedule);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        return NextResponse.json(
          { error: "Scheduled date and time must be in the future." },
          { status: 400 }
        );
      }
      scheduleDate = parsed;
    }

    let publishDate = existing.publishedAt;
    if (nextStatus === "PUBLISHED" && !publishDate) {
      publishDate = publishedAt ? new Date(publishedAt) : new Date();
    } else if (nextStatus === "SCHEDULED") {
      publishDate = null;
    } else if (publishedAt) {
      publishDate = new Date(publishedAt);
    }

    const sanitizedContent = content !== undefined ? sanitizeHtml(content) : undefined;
    const readingTime =
      sanitizedContent !== undefined ? calculateReadingTime(sanitizedContent) : undefined;

    await prisma.$transaction(async (tx) => {
      if (Array.isArray(tagIds)) {
        await tx.helpArticleTag.deleteMany({ where: { articleId: id } });
        const uniqueTags = Array.from(
          new Set(tagIds.filter((t: unknown) => typeof t === "string" && t.trim()))
        ) as string[];
        if (uniqueTags.length > 0) {
          await tx.helpArticleTag.createMany({
            data: uniqueTags.map((tagId) => ({ articleId: id, tagId })),
          });
        }
      }

      await tx.helpArticle.update({
        where: { id },
        data: {
          title: title !== undefined ? title.trim().slice(0, 255) : undefined,
          slug: cleanSlug.slice(0, 255),
          categoryId: categoryId !== undefined ? categoryId : undefined,
          excerpt: excerpt !== undefined ? excerpt?.trim() || null : undefined,
          content: sanitizedContent,
          featuredImage:
            featuredImage !== undefined
              ? featuredImage?.trim().slice(0, 512) || null
              : undefined,
          imageAlt:
            imageAlt !== undefined ? imageAlt?.trim().slice(0, 255) || null : undefined,
          status: nextStatus,
          isFeatured: isFeatured !== undefined ? Boolean(isFeatured) : undefined,
          metaTitle:
            metaTitle !== undefined ? metaTitle?.trim().slice(0, 255) || null : undefined,
          metaDescription:
            metaDescription !== undefined ? metaDescription?.trim() || null : undefined,
          canonicalUrl:
            canonicalUrl !== undefined
              ? canonicalUrl?.trim().slice(0, 512) || null
              : undefined,
          ogTitle:
            ogTitle !== undefined ? ogTitle?.trim().slice(0, 255) || null : undefined,
          ogDescription:
            ogDescription !== undefined ? ogDescription?.trim() || null : undefined,
          ogImage:
            ogImage !== undefined ? ogImage?.trim().slice(0, 512) || null : undefined,
          readingTime,
          publishedAt: publishDate,
          scheduledAt: scheduleDate,
        },
      });
    });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "UPDATE_HELP_ARTICLE",
      entityType: "HelpArticle",
      entityId: id,
      details: { slug: cleanSlug, status: nextStatus, scheduledAt: scheduleDate },
    });

    try {
      revalidatePath("/help");
      revalidatePath(`/help/${cleanSlug}`);
      if (existing.slug !== cleanSlug) {
        revalidatePath(`/help/${existing.slug}`);
      }
      revalidatePath(`/help/category/${existing.category.slug}`);
      if (nextCategorySlug !== existing.category.slug) {
        revalidatePath(`/help/category/${nextCategorySlug}`);
      }
      revalidatePath("/sitemap.xml");
    } catch {}

    return NextResponse.json({ success: true, slug: cleanSlug });
  } catch (error) {
    console.error("PUT /api/admin/help/articles/[id] error:", error);
    return NextResponse.json({ error: "Failed to update help article." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { admin, authorized } = await verifyAdminPermission("blog:delete");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const article = await prisma.helpArticle.findUnique({
      where: { id },
      include: { category: { select: { slug: true } } },
    });
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    await prisma.helpArticle.delete({ where: { id } });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "DELETE_HELP_ARTICLE",
      entityType: "HelpArticle",
      entityId: id,
      details: { title: article.title, slug: article.slug },
    });

    try {
      revalidatePath("/help");
      revalidatePath(`/help/${article.slug}`);
      revalidatePath(`/help/category/${article.category.slug}`);
      revalidatePath("/sitemap.xml");
    } catch {}

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/help/articles/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete help article." }, { status: 500 });
  }
}
