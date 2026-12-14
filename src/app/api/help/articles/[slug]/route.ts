import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";
import { sanitizeHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await publishDueScheduledHelpArticles({ shouldRevalidate: true });
    const { slug } = await params;

    const article = await prisma.helpArticle.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        category: { isActive: true },
      },
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
        featuredImage: true,
        imageAlt: true,
        isFeatured: true,
        readingTime: true,
        publishedAt: true,
        updatedAt: true,
        metaTitle: true,
        metaDescription: true,
        canonicalUrl: true,
        category: {
          select: { id: true, name: true, slug: true, icon: true },
        },
        tags: {
          include: { tag: { select: { id: true, name: true, slug: true } } },
        },
      },
    });

    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const [helpfulCount, notHelpfulCount] = await Promise.all([
      prisma.helpArticleFeedback.count({
        where: { articleId: article.id, isHelpful: true },
      }),
      prisma.helpArticleFeedback.count({
        where: { articleId: article.id, isHelpful: false },
      }),
    ]);

    return NextResponse.json({
      article: {
        ...article,
        content: sanitizeHtml(article.content),
        tags: article.tags.map((t) => t.tag),
        feedback: {
          helpful: helpfulCount,
          notHelpful: notHelpfulCount,
        },
      },
    });
  } catch (error) {
    console.error("GET /api/help/articles/[slug] error:", error);
    return NextResponse.json(
      { error: "Failed to load article." },
      { status: 500 }
    );
  }
}
