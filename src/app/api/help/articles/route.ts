import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await publishDueScheduledHelpArticles({ shouldRevalidate: true });

    const { searchParams } = new URL(request.url);
    const categorySlug = searchParams.get("category")?.trim() || "";
    const tagSlug = searchParams.get("tag")?.trim() || "";
    const featuredOnly = searchParams.get("featured") === "true";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(30, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));
    const skip = (page - 1) * limit;

    const where: any = {
      status: "PUBLISHED",
      category: {
        isActive: true,
        ...(categorySlug ? { slug: categorySlug } : {}),
      },
    };

    if (featuredOnly) {
      where.isFeatured = true;
    }

    if (tagSlug) {
      where.tags = {
        some: { tag: { slug: tagSlug } },
      };
    }

    const [articles, total] = await Promise.all([
      prisma.helpArticle.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { updatedAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          featuredImage: true,
          imageAlt: true,
          isFeatured: true,
          readingTime: true,
          publishedAt: true,
          updatedAt: true,
          category: {
            select: { id: true, name: true, slug: true, icon: true },
          },
          tags: {
            include: { tag: { select: { id: true, name: true, slug: true } } },
          },
        },
      }),
      prisma.helpArticle.count({ where }),
    ]);

    return NextResponse.json({
      articles: articles.map((a) => ({
        ...a,
        tags: a.tags.map((t) => t.tag),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET /api/help/articles error:", error);
    return NextResponse.json(
      { error: "Failed to load Help Center articles." },
      { status: 500 }
    );
  }
}
