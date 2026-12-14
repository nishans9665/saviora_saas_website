import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth/session";
import { sanitizeHtml } from "@/lib/sanitize";
import { HelpHeader } from "@/components/help/HelpHeader";
import { HelpFeedbackWidget } from "@/components/help/HelpFeedbackWidget";
import { Footer } from "@/components/ui/Footer";
import {
  extractHeadingsAndInjectIds,
  publishDueScheduledHelpArticles,
} from "@/lib/help/helpers";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  LifeBuoy,
  List,
  Tag,
} from "lucide-react";

export const dynamic = "force-dynamic";

const siteUrl = "https://saviora.app";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  await publishDueScheduledHelpArticles();
  const { slug } = await params;

  const article = await prisma.helpArticle.findFirst({
    where: { slug, status: "PUBLISHED", category: { isActive: true } },
    select: {
      title: true,
      slug: true,
      excerpt: true,
      featuredImage: true,
      metaTitle: true,
      metaDescription: true,
      canonicalUrl: true,
      ogTitle: true,
      ogDescription: true,
      ogImage: true,
      publishedAt: true,
      updatedAt: true,
    },
  });

  if (!article) {
    return {
      title: { absolute: "Article Not Found | Saviora Help Center" },
      robots: { index: false, follow: false },
    };
  }

  const title = article.metaTitle || `${article.title} | Saviora Help Center`;
  const description =
    article.metaDescription ||
    article.excerpt ||
    `Read "${article.title}" in the Saviora Help Center.`;
  const canonical = article.canonicalUrl
    ? article.canonicalUrl.replace(
        /^https?:\/\/(?:www|dashboard)\.saviora\.app/i,
        siteUrl
      )
    : `${siteUrl}/help/${article.slug}`;
  const ogImg =
    article.ogImage || article.featuredImage || `${siteUrl}/images/og-image.png`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title: article.ogTitle || title,
      description: article.ogDescription || description,
      url: canonical,
      siteName: "Saviora",
      type: "article",
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      images: [{ url: ogImg, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: article.ogTitle || title,
      description: article.ogDescription || description,
      images: [ogImg],
    },
  };
}

export default async function HelpArticleDetailsPage({ params }: ArticlePageProps) {
  await publishDueScheduledHelpArticles();
  const { slug } = await params;
  const admin = await getAdminSession().catch(() => null);

  const article = await prisma.helpArticle.findFirst({
    where: {
      slug,
      ...(admin ? {} : { status: "PUBLISHED", category: { isActive: true } }),
    },
    include: {
      category: {
        select: { id: true, name: true, slug: true, icon: true },
      },
      tags: {
        include: { tag: { select: { id: true, name: true, slug: true } } },
      },
    },
  });

  if (!article) {
    notFound();
  }

  // Record view count for public views of published articles (non-blocking)
  if (article.status === "PUBLISHED" && !admin) {
    prisma
      .$transaction([
        prisma.helpArticle.update({
          where: { id: article.id },
          data: { viewCount: { increment: 1 } },
        }),
        prisma.helpArticleView.create({
          data: { articleId: article.id },
        }),
      ])
      .catch(() => {});
  }

  const tagIds = article.tags.map((t) => t.tagId);

  const [sameCategoryArticles, relatedArticles, helpfulCount] = await Promise.all([
    prisma.helpArticle.findMany({
      where: {
        status: "PUBLISHED",
        categoryId: article.categoryId,
        NOT: { id: article.id },
      },
      take: 5,
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
      select: { id: true, title: true, slug: true, readingTime: true },
    }),
    prisma.helpArticle.findMany({
      where: {
        status: "PUBLISHED",
        NOT: { id: article.id },
        category: { isActive: true },
        OR: [
          ...(tagIds.length > 0
            ? [{ tags: { some: { tagId: { in: tagIds } } } }]
            : []),
          { categoryId: article.categoryId },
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
        category: { select: { name: true, slug: true } },
      },
    }),
    prisma.helpArticleFeedback.count({
      where: { articleId: article.id, isHelpful: true },
    }),
  ]);

  const sanitizedHtml = sanitizeHtml(article.content);
  const { html: contentWithIds, headings } =
    extractHeadingsAndInjectIds(sanitizedHtml);

  const formatDate = (date: Date | null) =>
    date
      ? new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }).format(date)
      : null;

  const publishedDateStr = formatDate(article.publishedAt);
  const updatedDateStr = formatDate(article.updatedAt);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: article.title,
        description: article.metaDescription || article.excerpt || article.title,
        image:
          article.ogImage ||
          article.featuredImage ||
          `${siteUrl}/images/og-image.png`,
        datePublished: (article.publishedAt || article.createdAt).toISOString(),
        dateModified: article.updatedAt.toISOString(),
        mainEntityOfPage: `${siteUrl}/help/${article.slug}`,
        author: {
          "@type": "Organization",
          name: "Saviora",
          url: `${siteUrl}/`,
        },
        publisher: {
          "@type": "Organization",
          name: "Saviora",
          logo: {
            "@type": "ImageObject",
            url: `${siteUrl}/android-chrome-512x512.png`,
          },
        },
        articleSection: article.category.name,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Help Center", item: `${siteUrl}/help` },
          {
            "@type": "ListItem",
            position: 3,
            name: article.category.name,
            item: `${siteUrl}/help/category/${article.category.slug}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: article.title,
            item: `${siteUrl}/help/${article.slug}`,
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {article.status === "PUBLISHED" && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <HelpHeader />

      <main className="flex-1 py-8 sm:py-12">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex items-center gap-1.5 text-xs text-slate-500 flex-wrap"
          >
            <Link href="/help" className="hover:text-primary-600 font-medium">
              Help Center
            </Link>
            <span>/</span>
            <Link
              href={`/help/category/${article.category.slug}`}
              className="hover:text-primary-600 font-medium"
            >
              {article.category.name}
            </Link>
            <span>/</span>
            <span className="text-slate-900 font-semibold truncate max-w-xs sm:max-w-md">
              {article.title}
            </span>
          </nav>

          {/* Admin Preview Notice for Non-Published Articles */}
          {article.status !== "PUBLISHED" && (
            <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Admin Preview Mode:</strong> Status is <strong>{article.status}</strong>
                  {article.status === "SCHEDULED" && article.scheduledAt
                    ? ` (scheduled for ${new Date(article.scheduledAt).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })})`
                    : ""}
                  . Public visitors cannot access this article yet.
                </span>
              </div>
              <Link
                href={`/admin/help/articles/${article.id}/edit`}
                className="font-semibold underline text-amber-950 whitespace-nowrap"
              >
                Edit Article &rarr;
              </Link>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left / Main Article Column */}
            <div className="lg:col-span-8 space-y-8">
              <article className="rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-10 shadow-2xs">
                <header className="pb-6 mb-7 border-b border-slate-100 space-y-4">
                  <Link
                    href={`/help/category/${article.category.slug}`}
                    className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold hover:bg-emerald-100/70 transition-colors"
                  >
                    {article.category.name}
                  </Link>

                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
                    {article.title}
                  </h1>

                  {article.excerpt && (
                    <p className="text-base text-slate-600 leading-relaxed">
                      {article.excerpt}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 pt-1">
                    {publishedDateStr && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        Published {publishedDateStr}
                      </span>
                    )}
                    {updatedDateStr && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        Last updated {updatedDateStr}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {article.readingTime} min read
                    </span>
                  </div>
                </header>

                {/* Optional Featured Image */}
                {article.featuredImage && (
                  <figure className="mb-8 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={article.featuredImage}
                      alt={article.imageAlt || article.title}
                      className="w-full h-auto max-h-[420px] object-cover"
                    />
                  </figure>
                )}

                {/* Sanitized Rich HTML Article Body */}
                <div
                  className="article-rich-content prose-slate max-w-none"
                  dangerouslySetInnerHTML={{ __html: contentWithIds }}
                />

                {/* Article Tags */}
                {article.tags.length > 0 && (
                  <div className="mt-9 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    {article.tags.map((t) => (
                      <Link
                        key={t.tag.id}
                        href={`/help/search?q=${encodeURIComponent(t.tag.name)}`}
                        className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 text-xs font-medium transition-colors"
                      >
                        #{t.tag.name}
                      </Link>
                    ))}
                  </div>
                )}
              </article>

              {/* Was this article helpful? */}
              {article.status === "PUBLISHED" && (
                <HelpFeedbackWidget
                  articleId={article.id}
                  initialHelpfulCount={helpfulCount}
                />
              )}

              {/* Bottom Related Articles */}
              {relatedArticles.length > 0 && (
                <section aria-labelledby="related-articles-bottom">
                  <h2
                    id="related-articles-bottom"
                    className="text-lg font-bold text-slate-900 mb-4"
                  >
                    Related Articles
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {relatedArticles.map((rel) => (
                      <Link
                        key={rel.id}
                        href={`/help/${rel.slug}`}
                        className="group rounded-2xl bg-white border border-slate-200/90 hover:border-primary-300 p-5 shadow-2xs hover:shadow-md transition-all"
                      >
                        <p className="text-[11px] font-semibold text-primary-600 mb-1">
                          {rel.category.name}
                        </p>
                        <h3 className="text-sm font-bold text-slate-900 group-hover:text-primary-600 transition-colors line-clamp-2">
                          {rel.title}
                        </h3>
                        {rel.excerpt && (
                          <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
                            {rel.excerpt}
                          </p>
                        )}
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* Contact Support CTA */}
              <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
                    <LifeBuoy className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Still have questions?
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Reach out to our team and we&rsquo;ll help you directly.
                    </p>
                  </div>
                </div>
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  <span>Contact Support</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Sticky Sidebar (Desktop) */}
            <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
              {/* Auto-generated Table of Contents */}
              {headings.length > 0 && (
                <nav
                  aria-label="Table of contents"
                  className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs"
                >
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-3">
                    <List className="w-3.5 h-3.5 text-primary-600" />
                    <span>On This Page</span>
                  </h2>
                  <ul className="space-y-2 text-xs">
                    {headings.map((h) => (
                      <li
                        key={h.id}
                        className={h.level === 3 ? "pl-3.5" : h.level === 2 ? "pl-1" : ""}
                      >
                        <a
                          href={`#${h.id}`}
                          className="block text-slate-600 hover:text-primary-600 leading-snug transition-colors"
                        >
                          {h.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}

              {/* Other Articles in Same Category */}
              {sameCategoryArticles.length > 0 && (
                <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      More in {article.category.name}
                    </h2>
                    <Link
                      href={`/help/category/${article.category.slug}`}
                      className="text-[11px] font-semibold text-primary-600 hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <ul className="space-y-2.5">
                    {sameCategoryArticles.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/help/${item.slug}`}
                          className="group flex items-start gap-2 text-xs text-slate-700 hover:text-primary-600 transition-colors"
                        >
                          <FileText
                            className="w-3.5 h-3.5 text-slate-400 group-hover:text-primary-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span className="leading-snug font-medium">{item.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Related Articles Sidebar */}
              {relatedArticles.length > 0 && (
                <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Related Guides
                  </h2>
                  <ul className="space-y-2.5">
                    {relatedArticles.slice(0, 4).map((rel) => (
                      <li key={rel.id}>
                        <Link
                          href={`/help/${rel.slug}`}
                          className="block text-xs font-medium text-slate-700 hover:text-primary-600 leading-snug transition-colors"
                        >
                          {rel.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
