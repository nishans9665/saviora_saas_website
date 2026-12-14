import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { HelpHeader } from "@/components/help/HelpHeader";
import { HelpSearchBar } from "@/components/help/HelpSearchBar";
import { HelpHighlightText } from "@/components/help/HelpHighlightText";
import { Footer } from "@/components/ui/Footer";
import { searchHelpArticles } from "@/lib/help/helpers";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  LifeBuoy,
  SearchX,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "Search Help Center | Saviora",
  },
  description: "Search Saviora Help Center guides, tutorials, and troubleshooting articles.",
  alternates: {
    canonical: "https://saviora.app/help",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default async function HelpSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q || "").trim();
  const categorySlug = sp.category?.trim() || undefined;
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);

  const searchData = await searchHelpArticles({
    query,
    categorySlug,
    page,
    limit: 10,
  });

  const buildPageHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (categorySlug) params.set("category", categorySlug);
    if (nextPage > 1) params.set("page", String(nextPage));
    return `/help/search?${params.toString()}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <HelpHeader />

      <main className="flex-1 py-10 sm:py-14">
        <div className="container mx-auto max-w-4xl px-4 sm:px-6">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-slate-500 flex items-center gap-1.5">
            <Link href="/help" className="hover:text-primary-600 font-medium inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Help Center</span>
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-semibold">Search Results</span>
          </nav>

          {/* Search Input */}
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-4">
              Search Help Center
            </h1>
            <HelpSearchBar initialQuery={query} categorySlug={categorySlug} size="hero" />
          </div>

          {/* Summary Header */}
          {query && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-slate-600">
                Found <strong className="text-slate-900">{searchData.pagination.total}</strong>{" "}
                {searchData.pagination.total === 1 ? "result" : "results"} for{" "}
                <strong className="text-slate-900">&ldquo;{query}&rdquo;</strong>
              </p>
              <Link
                href="/help"
                className="text-xs font-semibold text-primary-600 hover:text-primary-700"
              >
                Clear search
              </Link>
            </div>
          )}

          {/* Results List */}
          {!query ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">
                Enter a keyword to search Saviora Help Center
              </p>
              <p className="text-sm text-slate-500">
                Try searching for topics like monthly budgets, expense tracking, savings goals, or billing.
              </p>
            </div>
          ) : searchData.results.length > 0 ? (
            <div className="space-y-4">
              {searchData.results.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-white border border-slate-200/90 hover:border-primary-300 p-5 sm:p-6 shadow-2xs hover:shadow-md transition-all"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                    <Link
                      href={`/help/category/${item.category.slug}`}
                      className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100 transition-colors"
                    >
                      {item.category.name}
                    </Link>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {item.readingTime} min read
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    <Link
                      href={`/help/${item.slug}`}
                      className="hover:text-primary-600 transition-colors"
                    >
                      <HelpHighlightText text={item.title} query={query} />
                    </Link>
                  </h2>

                  {item.snippet && (
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      <HelpHighlightText text={item.snippet} query={query} />
                    </p>
                  )}

                  <div className="mt-3">
                    <Link
                      href={`/help/${item.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700"
                    >
                      <span>Read full article</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              ))}

              {/* Server-Side Pagination */}
              {searchData.pagination.totalPages > 1 && (
                <div className="pt-4 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Page {searchData.pagination.page} of {searchData.pagination.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    {searchData.pagination.page > 1 && (
                      <Link
                        href={buildPageHref(searchData.pagination.page - 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-primary-400 text-slate-700 font-semibold"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Previous
                      </Link>
                    )}
                    {searchData.pagination.page < searchData.pagination.totalPages && (
                      <Link
                        href={buildPageHref(searchData.pagination.page + 1)}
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
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 mx-auto">
                <SearchX className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">
                  No articles matched &ldquo;{query}&rdquo;
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Try broader keywords, browse categories on the Help Center homepage, or contact our support team.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/help"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" /> Browse All Categories
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold transition-colors"
                >
                  <LifeBuoy className="w-3.5 h-3.5" /> Contact Support
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
