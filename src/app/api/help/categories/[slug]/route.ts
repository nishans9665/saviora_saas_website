import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await publishDueScheduledHelpArticles({ shouldRevalidate: true });
    const { slug } = await params;

    const category = await prisma.helpCategory.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        displayOrder: true,
      },
    });

    if (!category) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(30, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));
    const skip = (page - 1) * limit;

    const where: any = {
      categoryId: category.id,
      status: "PUBLISHED",
    };

    if (q) {
      where.OR = [
        { title: { contains: q } },
        { excerpt: { contains: q } },
        { content: { contains: q } },
      ];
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
          tags: {
            include: { tag: { select: { id: true, name: true, slug: true } } },
          },
        },
      }),
      prisma.helpArticle.count({ where }),
    ]);

    return NextResponse.json({
      category,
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
    console.error("GET /api/help/categories/[slug] error:", error);
    return NextResponse.json(
      { error: "Failed to load category articles." },
      { status: 500 }
    );
  }
}
