import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/help/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const ip = getClientIp(request);
    const { slug: articleIdOrSlug } = await params;

    // Rate limit: max 20 feedback submissions per IP per 10 minutes
    const rl = checkRateLimit(`help:feedback:${ip}`, 20, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many feedback requests. Please try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body.isHelpful !== "boolean") {
      return NextResponse.json(
        { error: "Field 'isHelpful' (boolean) is required." },
        { status: 400 }
      );
    }

    const article = await prisma.helpArticle.findFirst({
      where: {
        status: "PUBLISHED",
        OR: [{ id: articleIdOrSlug }, { slug: articleIdOrSlug }],
      },
      select: { id: true },
    });

    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    await prisma.helpArticleFeedback.create({
      data: {
        articleId: article.id,
        isHelpful: body.isHelpful,
      },
    });

    const [helpful, notHelpful] = await Promise.all([
      prisma.helpArticleFeedback.count({
        where: { articleId: article.id, isHelpful: true },
      }),
      prisma.helpArticleFeedback.count({
        where: { articleId: article.id, isHelpful: false },
      }),
    ]);

    return NextResponse.json({
      success: true,
      feedback: { helpful, notHelpful },
    });
  } catch (error) {
    console.error("POST /api/help/articles/[articleId]/feedback error:", error);
    return NextResponse.json(
      { error: "Failed to record feedback." },
      { status: 500 }
    );
  }
}
