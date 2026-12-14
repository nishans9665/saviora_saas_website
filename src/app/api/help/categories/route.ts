import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await publishDueScheduledHelpArticles({ shouldRevalidate: true });

    const categories = await prisma.helpCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        displayOrder: true,
        _count: {
          select: {
            articles: {
              where: { status: "PUBLISHED" },
            },
          },
        },
      },
    });

    return NextResponse.json({
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        icon: c.icon,
        displayOrder: c.displayOrder,
        articleCount: c._count.articles,
      })),
    });
  } catch (error) {
    console.error("GET /api/help/categories error:", error);
    return NextResponse.json(
      { error: "Failed to load Help Center categories." },
      { status: 500 }
    );
  }
}
