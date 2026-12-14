import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { publishDueScheduledPosts } from "@/lib/blog/scheduler";
import { AnimatedSection } from "@/components/ui/AnimatedSection";
import { ArrowRight, BookOpen, Calendar, Clock, User } from "lucide-react";

function getPlainExcerpt(excerpt: string | null, content: string): string {
  if (excerpt && excerpt.trim().length > 0) {
    return excerpt.trim();
  }
  const stripped = content
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.length > 150 ? `${stripped.slice(0, 147)}...` : stripped;
}

function formatDate(date: Date | null): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export async function LatestBlogPosts() {
  let posts: Array<{
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    content: string;
    featuredImage: string | null;
    featuredImageAlt: string | null;
    publishedAt: Date | null;
    createdAt: Date;
    author: { name: string };
    categories: Array<{ category: { name: string; slug: string } }>;
  }> = [];

  try {
    await publishDueScheduledPosts();

    posts = await prisma.blogPost.findMany({
      where: {
        status: "PUBLISHED",
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
        featuredImage: true,
        featuredImageAlt: true,
        publishedAt: true,
        createdAt: true,
        author: {
          select: { name: true },
        },
        categories: {
          include: {
            category: {
              select: { name: true, slug: true },
            },
          },
        },
      },
    });
  } catch (error) {
    console.error("Failed to fetch latest blog posts for homepage:", error);
    return null;
  }

  if (posts.length === 0) {
    return null;
  }

  return (
    <section
      id="latest-articles"
      className="py-20 lg:py-24 relative overflow-hidden bg-white dark:bg-slate-950 border-y border-slate-100 dark:border-slate-900"
    >
      <div className="container mx-auto px-4 md:px-6 relative z-10">
        {/* Section Header */}
        <AnimatedSection className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 py-1 px-3.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-semibold border border-emerald-200/70 dark:border-emerald-800/60 mb-4">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Latest From Our Blog</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">
            Latest Articles &amp;{" "}
            <span className="text-gradient">Financial Insights</span>
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400">
            Stay up to date with practical budgeting guides, expense tracking tips, savings strategies, and the latest Saviora product updates.
          </p>
        </AnimatedSection>

        {/* 3 Latest Blog Post Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {posts.map((post, index) => {
            const primaryCategory = post.categories[0]?.category;
            const plainText = post.content.replace(/<[^>]+>/g, " ").trim();
            const wordCount = plainText ? plainText.split(/\s+/).length : 0;
            const readingTime = Math.max(1, Math.ceil(wordCount / 200));
            const summary = getPlainExcerpt(post.excerpt, post.content);
            const displayDate = formatDate(post.publishedAt || post.createdAt);

            return (
              <AnimatedSection key={post.id} delay={index * 0.1} className="h-full">
                <article className="h-full flex flex-col rounded-3xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs hover:shadow-xl hover:border-emerald-300 dark:hover:border-emerald-700 hover:-translate-y-1 transition-all duration-300 group">
                  {/* Featured Image */}
                  {post.featuredImage ? (
                    <Link
                      href={`/blog/${post.slug}`}
                      className="relative aspect-video overflow-hidden bg-slate-100 dark:bg-slate-800 block"
                    >
                      <img
                        src={post.featuredImage}
                        alt={post.featuredImageAlt || post.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </Link>
                  ) : (
                    <Link
                      href={`/blog/${post.slug}`}
                      className="aspect-video bg-gradient-to-tr from-emerald-500/15 via-primary-500/10 to-slate-100 dark:to-slate-800 flex items-center justify-center text-emerald-600/60 dark:text-emerald-400/60"
                    >
                      <BookOpen className="w-10 h-10" />
                    </Link>
                  )}

                  {/* Card Body */}
                  <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      {/* Category, Date & Reading Time */}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        {primaryCategory && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-semibold">
                            {primaryCategory.name}
                          </span>
                        )}
                        {displayDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {displayDate}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {readingTime} min read
                        </span>
                      </div>

                      {/* Post Title */}
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                        <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                      </h3>

                      {/* Post Excerpt */}
                      {summary && (
                        <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                          {summary}
                        </p>
                      )}
                    </div>

                    {/* Footer: Author + Read Article */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-medium truncate">
                        <User className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{post.author.name}</span>
                      </span>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap group-hover:translate-x-0.5 transition-transform"
                      >
                        <span>Read Article</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              </AnimatedSection>
            );
          })}
        </div>

        {/* Bottom CTA to Full Blog */}
        <AnimatedSection className="text-center mt-12">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-200 group"
          >
            <span>View All Blog Articles</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </AnimatedSection>
      </div>
    </section>
  );
}
