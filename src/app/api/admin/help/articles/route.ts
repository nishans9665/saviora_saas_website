import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import {
  calculateReadingTime,
  publishDueScheduledHelpArticles,
  slugifyHelp,
} from "@/lib/help/helpers";
import { sanitizeHtml } from "@/lib/sanitize";

export async function GET(request: Request) {
  try {
    const { authorized } = await verifyAdminPermission("blog:read");
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await publishDueScheduledHelpArticles({ shouldRevalidate: true });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "ALL";
    const categoryId = searchParams.get("categoryId") || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { slug: { contains: search } },
        { excerpt: { contains: search } },
      ];
    }
    if (status !== "ALL") {
      where.status = status;
    }
    if (categoryId) {
      where.categoryId = categoryId;
    }

    const [articles, total] = await Promise.all([
      prisma.helpArticle.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ updatedAt: "desc" }],
        include: {
          category: { select: { id: true, name: true, slug: true, icon: true } },
          author: { select: { id: true, name: true } },
          tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
        },
      }),
      prisma.helpArticle.count({ where }),
    ]);

    return NextResponse.json({
      articles,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/help/articles error:", error);
    return NextResponse.json(
      { error: "Failed to fetch help articles." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { admin, authorized } = await verifyAdminPermission("blog:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    if (!title?.trim()) {
      return NextResponse.json({ error: "Article title is required." }, { status: 400 });
    }

    if (!categoryId?.trim()) {
      return NextResponse.json({ error: "Please select a Help Center category." }, { status: 400 });
    }

    const category = await prisma.helpCategory.findUnique({
      where: { id: categoryId },
      select: { id: true, slug: true },
    });
    if (!category) {
      return NextResponse.json({ error: "Selected category does not exist." }, { status: 400 });
    }

    const sanitizedContent = sanitizeHtml(content || "");
    if (!sanitizedContent.replace(/<[^>]+>/g, " ").trim()) {
      return NextResponse.json({ error: "Article content is required." }, { status: 400 });
    }

    const cleanSlug = slugifyHelp(slug || title);
    if (!cleanSlug) {
      return NextResponse.json({ error: "A valid URL slug is required." }, { status: 400 });
    }

    const existing = await prisma.helpArticle.findUnique({
      where: { slug: cleanSlug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A help article with this URL slug already exists." },
        { status: 409 }
      );
    }

    const validStatuses = ["DRAFT", "PUBLISHED", "SCHEDULED", "ARCHIVED"];
    const articleStatus = validStatuses.includes(status) ? status : "DRAFT";

    let scheduleDate: Date | null = null;
    if (articleStatus === "SCHEDULED") {
      if (!scheduledAt) {
        return NextResponse.json(
          { error: "Please choose a scheduled publish date and time." },
          { status: 400 }
        );
      }
      const parsed = new Date(scheduledAt);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        return NextResponse.json(
          { error: "Scheduled date and time must be in the future." },
          { status: 400 }
        );
      }
      scheduleDate = parsed;
    }

    const publishDate =
      articleStatus === "PUBLISHED"
        ? publishedAt
          ? new Date(publishedAt)
          : new Date()
        : null;

    const readingTime = calculateReadingTime(sanitizedContent);
    const uniqueTagIds: string[] = Array.isArray(tagIds)
      ? Array.from(new Set(tagIds.filter((t: unknown) => typeof t === "string" && t.trim())))
      : [];

    const article = await prisma.helpArticle.create({
      data: {
        categoryId: category.id,
        authorId: admin.id,
        title: title.trim().slice(0, 255),
        slug: cleanSlug.slice(0, 255),
        excerpt: excerpt?.trim() || null,
        content: sanitizedContent,
        featuredImage: featuredImage?.trim().slice(0, 512) || null,
        imageAlt: imageAlt?.trim().slice(0, 255) || null,
        status: articleStatus,
        isFeatured: Boolean(isFeatured),
        metaTitle: metaTitle?.trim().slice(0, 255) || null,
        metaDescription: metaDescription?.trim() || null,
        canonicalUrl: canonicalUrl?.trim().slice(0, 512) || null,
        ogTitle: ogTitle?.trim().slice(0, 255) || null,
        ogDescription: ogDescription?.trim() || null,
        ogImage: ogImage?.trim().slice(0, 512) || null,
        readingTime,
        publishedAt: publishDate,
        scheduledAt: scheduleDate,
        tags:
          uniqueTagIds.length > 0
            ? {
                create: uniqueTagIds.map((tagId) => ({
                  tag: { connect: { id: tagId } },
                })),
              }
            : undefined,
      },
    });

    await logAuditEvent({
      adminUserId: admin.id,
      action: "CREATE_HELP_ARTICLE",
      entityType: "HelpArticle",
      entityId: article.id,
      details: {
        title: article.title,
        slug: article.slug,
        status: article.status,
        scheduledAt: article.scheduledAt,
      },
    });

    try {
      revalidatePath("/help");
      revalidatePath(`/help/${article.slug}`);
      revalidatePath(`/help/category/${category.slug}`);
      revalidatePath("/sitemap.xml");
    } catch {}

    return NextResponse.json({ success: true, article }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/help/articles error:", error);
    return NextResponse.json({ error: "Failed to create help article." }, { status: 500 });
  }
}
