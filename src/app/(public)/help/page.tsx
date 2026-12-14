import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { HelpHeader } from "@/components/help/HelpHeader";
import { HelpSearchBar } from "@/components/help/HelpSearchBar";
import { Footer } from "@/components/ui/Footer";
import { HelpCategoryIcon } from "@/lib/help/icons";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";
import {
  ArrowRight,
  Clock,
  FileText,
  LifeBuoy,
  Sparkles,
  BookOpen,
} from "lucide-react";

export const revalidate = 60;

const siteUrl = "https://saviora.app";

export const metadata: Metadata = {
  title: {
    absolute: "Help Center & Knowledge Base | Saviora",
  },
  description:
    "Find answers, explore guides, and learn how to get the most out of Saviora personal finance, monthly budgeting, expense tracking, and savings goals.",
  alternates: {
    canonical: `${siteUrl}/help`,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Help Center & Knowledge Base | Saviora",
    description:
      "Search guides, browse help categories, and troubleshoot common questions about Saviora.",
    url: `${siteUrl}/help`,
    siteName: "Saviora",
    type: "website",
    images: [
      {
        url: `${siteUrl}/images/og-image.png`,
        width: 1200,
        height: 630,
        alt: "Saviora Help Center",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Help Center & Knowledge Base | Saviora",
    description:
      "Search guides, browse help categories, and get the most out of Saviora.",
    images: [`${siteUrl}/images/og-image.png`],
  },
};

export default async function HelpCenterHomePage() {
  await publishDueScheduledHelpArticles();

  let categories: Array<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string;
    _count: { articles: number };
  }> = [];

  let featuredArticles: Array<{
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    readingTime: number;
    category: { name: string; slug: string };
  }> = [];

  let recentArticles: Array<{
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    readingTime: number;
    publishedAt: Date | null;
    updatedAt: Date;
    category: { name: string; slug: string };
  }> = [];

  try {
    [categories, featuredArticles, recentArticles] = await Promise.all([
      prisma.helpCategory.findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          icon: true,
          _count: {
            select: {
              articles: { where: { status: "PUBLISHED" } },
            },
          },
        },
      }),
      prisma.helpArticle.findMany({
        where: {
          status: "PUBLISHED",
          isFeatured: true,
          category: { isActive: true },
        },
        take: 6,
        orderBy: [{ publishedAt: "desc" }, { viewCount: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          readingTime: true,
          category: { select: { name: true, slug: true } },
        },
      }),
      prisma.helpArticle.findMany({
        where: {
          status: "PUBLISHED",
          category: { isActive: true },
        },
        take: 6,
        orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          readingTime: true,
          publishedAt: true,
          updatedAt: true,
          category: { select: { name: true, slug: true } },
        },
      }),
    ]);
  } catch (error) {
    console.error("Failed to load Help Center homepage data:", error);
  }

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${siteUrl}/help#webpage`,
        url: `${siteUrl}/help`,
        name: "Saviora Help Center",
        description:
          "Find answers, explore guides, and learn how to get the most out of Saviora.",
        isPartOf: { "@id": `${siteUrl}/#website` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/help/search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Help Center", item: `${siteUrl}/help` },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />

      <HelpHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative bg-gradient-to-b from-white via-emerald-50/40 to-slate-50 border-b border-slate-200/70 pt-14 pb-16 sm:pt-20 sm:pb-20">
          <div className="container mx-auto max-w-3xl px-4 sm:px-6 text-center">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900">
              How can we help you?
            </h1>
            <p className="mt-3.5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
              Find answers, explore guides and learn how to get the most out of Saviora.
            </p>

            <div className="mt-8 max-w-2xl mx-auto">
              <HelpSearchBar size="hero" />
            </div>
          </div>
        </section>

        {/* Browse Categories Section */}
        <section aria-labelledby="browse-categories-heading" className="py-14 sm:py-16">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <h2
                id="browse-categories-heading"
                className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
              >
                Browse Categories
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Explore guides organized by Saviora features and account topics.
              </p>
            </div>

            {categories.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/help/category/${cat.slug}`}
                    className="group flex flex-col justify-between rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs hover:shadow-md hover:border-primary-300 hover:-translate-y-0.5 transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 group-hover:bg-primary-600 group-hover:text-white group-hover:border-primary-600 transition-colors">
                          <HelpCategoryIcon icon={cat.icon} className="w-5 h-5" alt={cat.name} />
                        </span>
                        <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                          {cat._count.articles}{" "}
                          {cat._count.articles === 1 ? "article" : "articles"}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 group-hover:text-primary-600 transition-colors">
                        {cat.name}
                      </h3>
                      {cat.description && (
                        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                          {cat.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1 text-xs font-semibold text-primary-600">
                      <span>Browse guides</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">
                Help categories are being set up. Check back soon or contact support.
              </div>
            )}
          </div>
        </section>

        {/* Popular / Featured Articles */}
        {featuredArticles.length > 0 && (
          <section
            aria-labelledby="featured-articles-heading"
            className="py-12 sm:py-14 bg-white border-y border-slate-200/80"
          >
            <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-2 mb-7">
                <Sparkles className="w-5 h-5 text-primary-600" aria-hidden="true" />
                <h2
                  id="featured-articles-heading"
                  className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
                >
                  Popular &amp; Featured Articles
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {featuredArticles.map((article) => (
                  <Link
                    key={article.id}
                    href={`/help/${article.slug}`}
                    className="group flex flex-col justify-between rounded-2xl bg-slate-50/70 hover:bg-white border border-slate-200/90 hover:border-primary-300 p-5 hover:shadow-md transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2.5">
                        <span className="font-semibold text-primary-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          {article.category.name}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {article.readingTime} min read
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-primary-600 transition-colors line-clamp-2">
                        {article.title}
                      </h3>
                      {article.excerpt && (
                        <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                          {article.excerpt}
                        </p>
                      )}
                    </div>

                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary-600">
                      <span>Read article</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Recently Published Articles */}
        <section aria-labelledby="recent-articles-heading" className="py-14 sm:py-16">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4 mb-7">
              <div>
                <h2
                  id="recent-articles-heading"
                  className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
                >
                  Recently Published Articles
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Latest guides and step-by-step documentation from the Saviora team.
                </p>
              </div>
            </div>

            {recentArticles.length > 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                {recentArticles.map((article) => (
                  <Link
                    key={article.id}
                    href={`/help/${article.slug}`}
                    className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <FileText
                        className="w-5 h-5 text-primary-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-primary-600 transition-colors">
                          {article.title}
                        </h3>
                        {article.excerpt && (
                          <p className="text-xs sm:text-sm text-slate-600 line-clamp-1 mt-0.5">
                            {article.excerpt}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0 pl-8 sm:pl-0">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                        {article.category.name}
                      </span>
                      <span className="whitespace-nowrap">{article.readingTime} min read</span>
                      <ArrowRight
                        className="w-4 h-4 text-slate-300 group-hover:text-primary-600 transition-colors"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-emerald-600 mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-900">
                  Help articles are coming soon
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  We are publishing verified guides across each category above. Need immediate help? Reach out to our team below.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Still Need Help / Contact Support Section */}
        <section className="pb-16 sm:pb-20">
          <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-white border border-slate-200 p-8 sm:p-10 text-center shadow-xs">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 mb-4">
                <LifeBuoy className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">Still need help?</h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-lg mx-auto">
                Can&rsquo;t find the answer you&rsquo;re looking for? Our support team is ready to help with your Saviora account, billing, or technical questions.
              </p>
              <div className="mt-6">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  <span>Contact Support</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
