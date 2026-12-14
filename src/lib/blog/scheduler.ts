import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

interface PublishDueOptions {
  /**
   * Set true only inside Route Handlers / Server Actions / Cron endpoints.
   * Keep false during React Server Component render (Next.js forbids revalidatePath during render).
   */
  shouldRevalidate?: boolean;
}

/**
 * Automatically publishes any SCHEDULED blog posts whose scheduledAt timestamp
 * is due (scheduledAt <= now). Uses conditional updateMany per post so concurrent
 * requests stay idempotent and preserve each post's exact scheduled publish timestamp.
 */
export async function publishDueScheduledPosts(
  options: PublishDueOptions = {}
): Promise<number> {
  const { shouldRevalidate = false } = options;

  try {
    const now = new Date();

    const duePosts = await prisma.blogPost.findMany({
      where: {
        status: "SCHEDULED",
        scheduledAt: {
          lte: now,
        },
      },
      select: {
        id: true,
        slug: true,
        scheduledAt: true,
      },
    });

    if (duePosts.length === 0) {
      return 0;
    }

    const publishedSlugs: string[] = [];

    await Promise.all(
      duePosts.map(async (post) => {
        const publishTimestamp = post.scheduledAt ?? now;
        const result = await prisma.blogPost.updateMany({
          where: {
            id: post.id,
            status: "SCHEDULED",
          },
          data: {
            status: "PUBLISHED",
            publishedAt: publishTimestamp,
            scheduledAt: null,
          },
        });

        if (result.count > 0) {
          publishedSlugs.push(post.slug);
        }
      })
    );

    if (shouldRevalidate && publishedSlugs.length > 0) {
      try {
        revalidatePath("/");
        revalidatePath("/blog");
        for (const slug of publishedSlugs) {
          revalidatePath(`/blog/${slug}`);
        }
      } catch {
        // Ignore revalidation errors outside request/action lifecycle
      }
    }

    return publishedSlugs.length;
  } catch (error) {
    console.error("Failed to auto-publish due scheduled blog posts:", error);
    return 0;
  }
}
