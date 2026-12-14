import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await publishDueScheduledHelpArticles({ shouldRevalidate: true });
    const { searchParams } = new URL(request.url);
    const limit = Math.min(20, Math.max(1, parseInt(searchParams.get("limit") || "6", 10) || 6));

    const articles = await prisma.helpArticle.findMany({
      where: {
        status: "PUBLISHED",
        isFeatured: true,
        category: { isActive: true },
      },
      take: limit,
      orderBy: [{ publishedAt: "desc" }, { viewCount: "desc" }],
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

    return NextResponse.json({ articles });
  } catch (error) {
    console.error("GET /api/help/featured error:", error);
    return NextResponse.json(
      { error: "Failed to load featured articles." },
      { status: 500 }
    );
  }
}
