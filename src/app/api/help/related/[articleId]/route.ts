import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ articleId: string }> }
) {
  try {
    await publishDueScheduledHelpArticles({ shouldRevalidate: true });
    const { articleId } = await params;

    const current = await prisma.helpArticle.findUnique({
      where: { id: articleId },
      select: {
        id: true,
        categoryId: true,
        tags: { select: { tagId: true } },
      },
    });

    if (!current) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const tagIds = current.tags.map((t) => t.tagId);

    const related = await prisma.helpArticle.findMany({
      where: {
        status: "PUBLISHED",
        NOT: { id: current.id },
        category: { isActive: true },
        OR: [
          { categoryId: current.categoryId },
          ...(tagIds.length > 0
            ? [{ tags: { some: { tagId: { in: tagIds } } } }]
            : []),
        ],
      },
      take: 4,
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        readingTime: true,
        publishedAt: true,
        updatedAt: true,
        category: {
          select: { id: true, name: true, slug: true, icon: true },
        },
      },
    });

    return NextResponse.json({ articles: related });
  } catch (error) {
    console.error("GET /api/help/related/[articleId] error:", error);
    return NextResponse.json(
      { error: "Failed to load related articles." },
      { status: 500 }
    );
  }
}
