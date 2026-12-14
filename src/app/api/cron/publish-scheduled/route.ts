import { NextResponse } from "next/server";
import { publishDueScheduledPosts } from "@/lib/blog/scheduler";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";
import { verifyAdminPermission } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

async function isAuthorized(request: Request): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  // Also allow authenticated admins with blog:write permission to trigger manually
  const { authorized } = await verifyAdminPermission("blog:write").catch(() => ({
    authorized: false,
  }));
  if (authorized) {
    return true;
  }

  // If CRON_SECRET is not configured in local dev, allow localhost cron trigger
  return !cronSecret && process.env.NODE_ENV !== "production";
}

export async function GET(request: Request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [publishedBlogCount, publishedHelpCount] = await Promise.all([
    publishDueScheduledPosts({ shouldRevalidate: true }),
    publishDueScheduledHelpArticles({ shouldRevalidate: true }),
  ]);
  return NextResponse.json({
    success: true,
    publishedCount: publishedBlogCount + publishedHelpCount,
    publishedBlogCount,
    publishedHelpCount,
    checkedAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  return GET(request);
}
