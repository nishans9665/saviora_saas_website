import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { HelpHeader } from "@/components/help/HelpHeader";
import { HelpSearchBar } from "@/components/help/HelpSearchBar";
import { HelpHighlightText } from "@/components/help/HelpHighlightText";
import { Footer } from "@/components/ui/Footer";
import { HelpCategoryIcon } from "@/lib/help/icons";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  LifeBuoy,
} from "lucide-react";

export const dynamic = "force-dynamic";

const siteUrl = "https://saviora.app";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  await publishDueScheduledHelpArticles();
  const { slug } = await params;
  const sp = await searchParams;
  const hasFilter = Boolean(sp.q?.trim() || (sp.page && sp.page !== "1"));

  const category = await prisma.helpCategory.findFirst({
    where: { slug, isActive: true },
    select: { name: true, description: true, slug: true },
  });

  if (!category) {
    return { title: "Category Not Found | Saviora Help Center" };
  }

  const title = `${category.name} – Help Center | Saviora`;
  const description =
    category.description ||
    `Browse Saviora Help Center guides and tutorials for ${category.name}.`;
  const canonicalUrl = `${siteUrl}/help/category/${category.slug}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    robots: hasFilter
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "Saviora",
      type: "website",
      images: [{ url: `${siteUrl}/images/og-image.png`, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${siteUrl}/images/og-image.png`],
    },
  };
}

export default async function HelpCategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  await publishDueScheduledHelpArticles();
  const { slug } = await params;
  const sp = await searchParams;
  const query = (sp.q || "").trim();
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const limit = 12;
  const skip = (page - 1) * limit;

  const category = await prisma.helpCategory.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
    },
  });

  if (!category) {
    notFound();
  }

  const where: any = {
    categoryId: category.id,
    status: "PUBLISHED",
  };

  if (query) {
    where.OR = [
      { title: { contains: query } },
      { excerpt: { contains: query } },
      { content: { contains: query } },
      { tags: { some: { tag: { name: { contains: query } } } } },
    ];
  }

  const [articles, totalFiltered, totalCategoryPublished, otherCategories] =
    await Promise.all([
      prisma.helpArticle.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { updatedAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          isFeatured: true,
          readingTime: true,
          publishedAt: true,
          updatedAt: true,
        },
      }),
      prisma.helpArticle.count({ where }),
      prisma.helpArticle.count({
        where: { categoryId: category.id, status: "PUBLISHED" },
      }),
      prisma.helpCategory.findMany({
        where: { isActive: true, NOT: { id: category.id } },
        take: 6,
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true },
      }),
    ]);

  const totalPages = Math.ceil(totalFiltered / limit);

  const buildPageHref = (nextPage: number) => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (nextPage > 1) p.set("page", String(nextPage));
    const qs = p.toString();
    return qs ? `/help/category/${category.slug}?${qs}` : `/help/category/${category.slug}`;
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: `${category.name} – Saviora Help Center`,
        description: category.description || undefined,
        url: `${siteUrl}/help/category/${category.slug}`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Help Center", item: `${siteUrl}/help` },
          {
            "@type": "ListItem",
            position: 3,
            name: category.name,
            item: `${siteUrl}/help/category/${category.slug}`,
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <HelpHeader />

      <main className="flex-1 py-10 sm:py-14">
        <div className="container mx-auto max-w-4xl px-4 sm:px-6">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex items-center gap-1.5 text-xs text-slate-500 flex-wrap"
          >
            <Link href="/help" className="hover:text-primary-600 font-medium">
              Help Center
            </Link>
            <span>/</span>
            <span className="text-slate-900 font-semibold">{category.name}</span>
          </nav>

          {/* Category Header Card */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-2xs mb-8">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 shrink-0">
                <HelpCategoryIcon icon={category.icon} className="w-6 h-6" alt={category.name} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {category.name}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                    {totalCategoryPublished}{" "}
                    {totalCategoryPublished === 1 ? "article" : "articles"}
                  </span>
                </div>
                {category.description && (
                  <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                    {category.description}
                  </p>
                )}
              </div>
            </div>

            {/* Search within Category */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <HelpSearchBar
                initialQuery={query}
                categorySlug={category.slug}
                size="compact"
                placeholder={`Search inside ${category.name}...`}
              />
            </div>
          </div>

          {/* Articles Listing */}
          {articles.length > 0 ? (
            <div className="space-y-4">
              {articles.map((article) => {
                const updatedDate = new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                }).format(article.updatedAt);

                return (
                  <article
                    key={article.id}
                    className="group rounded-2xl bg-white border border-slate-200/90 hover:border-primary-300 p-5 sm:p-6 shadow-2xs hover:shadow-md transition-all"
                  >
                    <Link href={`/help/${article.slug}`} className="block">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-primary-600 transition-colors">
                              {query ? (
                                <HelpHighlightText text={article.title} query={query} />
                              ) : (
                                article.title
                              )}
                            </h2>
                            {article.isFeatured && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                                Featured
                              </span>
                            )}
                          </div>

                          {article.excerpt && (
                            <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                              {query ? (
                                <HelpHighlightText text={article.excerpt} query={query} />
                              ) : (
                                article.excerpt
                              )}
                            </p>
                          )}

                          <div className="pt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              Updated {updatedDate}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {article.readingTime} min read
                            </span>
                          </div>
                        </div>

                        <ArrowRight
                          className="w-5 h-5 text-slate-300 group-hover:text-primary-600 shrink-0 mt-1 transition-all group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  </article>
                );
              })}

              {totalPages > 1 && (
                <div className="pt-4 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    {page > 1 && (
                      <Link
                        href={buildPageHref(page - 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-primary-400 text-slate-700 font-semibold"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Previous
                      </Link>
                    )}
                    {page < totalPages && (
                      <Link
                        href={buildPageHref(page + 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-primary-400 text-slate-700 font-semibold"
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
              <FileText className="w-8 h-8 text-slate-400 mx-auto" />
              <h2 className="text-base font-bold text-slate-900">
                {query
                  ? `No matching articles in ${category.name}`
                  : `No published articles in ${category.name} yet`}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {query
                  ? "Try clearing your search filter or searching across the entire Help Center."
                  : "Guides for this category are currently being prepared. Contact our team if you need immediate assistance."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {query ? (
                  <Link
                    href={`/help/category/${category.slug}`}
                    className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                  >
                    Clear category search
                  </Link>
                ) : (
                  <Link
                    href="/help"
                    className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                  >
                    Back to Help Center
                  </Link>
                )}
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold"
                >
                  <LifeBuoy className="w-3.5 h-3.5" /> Contact Support
                </Link>
              </div>
            </div>
          )}

          {/* Other Categories Quick Navigation */}
          {otherCategories.length > 0 && (
            <div className="mt-12 pt-8 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Explore Other Categories
              </h3>
              <div className="flex flex-wrap gap-2">
                {otherCategories.map((other) => (
                  <Link
                    key={other.id}
                    href={`/help/category/${other.slug}`}
                    className="px-3.5 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-primary-300 text-xs font-semibold text-slate-700 hover:text-primary-700 transition-colors"
                  >
                    {other.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
