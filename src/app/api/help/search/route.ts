import { NextResponse } from "next/server";
import { searchHelpArticles } from "@/lib/help/helpers";
import { checkRateLimit, getClientIp } from "@/lib/help/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    // Rate limit: max 60 search requests per IP per minute
    const rl = checkRateLimit(`help:search:${ip}`, 60, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many search requests. Please wait a moment." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").slice(0, 160);
    const categorySlug = searchParams.get("category")?.trim() || undefined;
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(20, Math.max(1, parseInt(searchParams.get("limit") || "10", 10) || 10));

    const data = await searchHelpArticles({
      query: q,
      categorySlug,
      page,
      limit,
    });

    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/help/search error:", error);
    return NextResponse.json(
      { error: "Search is temporarily unavailable." },
      { status: 500 }
    );
  }
}
