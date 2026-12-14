"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X, Loader2, ArrowRight, FileText } from "lucide-react";
import { HelpHighlightText } from "./HelpHighlightText";

interface SuggestionItem {
  id: string;
  title: string;
  slug: string;
  snippet: string;
  category: {
    name: string;
    slug: string;
  };
}

interface HelpSearchBarProps {
  initialQuery?: string;
  categorySlug?: string;
  placeholder?: string;
  size?: "hero" | "compact";
}

export function HelpSearchBar({
  initialQuery = "",
  categorySlug,
  placeholder = "Search for articles, guides, or topics (e.g. monthly budget)...",
  size = "hero",
}: HelpSearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Debounced live search suggestions
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setTotalMatches(0);
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          q: trimmed,
          limit: "6",
        });
        if (categorySlug) {
          params.set("category", categorySlug);
        }

        const res = await fetch(`/api/help/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setSuggestions(Array.isArray(data.results) ? data.results : []);
        setTotalMatches(data.pagination?.total || 0);
        setIsOpen(true);
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setSuggestions([]);
        }
      } finally {
        setIsLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query, categorySlug]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setIsOpen(false);

    if (categorySlug) {
      const target = trimmed
        ? `/help/category/${categorySlug}?q=${encodeURIComponent(trimmed)}`
        : `/help/category/${categorySlug}`;
      router.push(target);
      return;
    }

    if (trimmed) {
      router.push(`/help/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/help");
    }
  };

  const handleClear = () => {
    setQuery("");
    setSuggestions([]);
    setTotalMatches(0);
    setIsOpen(false);
    if (initialQuery) {
      router.push(categorySlug ? `/help/category/${categorySlug}` : "/help");
    }
  };

  const searchAllHref = categorySlug
    ? `/help/category/${categorySlug}?q=${encodeURIComponent(query.trim())}`
    : `/help/search?q=${encodeURIComponent(query.trim())}`;

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} role="search" className="relative">
        <Search
          className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 ${
            size === "hero" ? "w-5 h-5" : "w-4 h-4"
          }`}
          aria-hidden="true"
        />

        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length >= 2) setIsOpen(true);
          }}
          onFocus={() => {
            if (query.trim().length >= 2 && (suggestions.length > 0 || !isLoading)) {
              setIsOpen(true);
            }
          }}
          placeholder={placeholder}
          aria-label="Search Help Center articles"
          className={`w-full bg-white border border-slate-200/90 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all ${
            size === "hero"
              ? "pl-12 pr-24 py-3.5 sm:py-4 rounded-2xl text-sm sm:text-base shadow-md shadow-slate-900/5"
              : "pl-10 pr-20 py-2.5 rounded-xl text-sm shadow-2xs"
          }`}
        />

        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {isLoading && (
            <Loader2 className="w-4 h-4 text-primary-600 animate-spin" aria-hidden="true" />
          )}
          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            className={`rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-semibold transition-colors cursor-pointer ${
              size === "hero" ? "px-4 py-2 text-xs sm:text-sm" : "px-3 py-1.5 text-xs"
            }`}
          >
            Search
          </button>
        </div>
      </form>

      {/* Live Search Suggestions Dropdown */}
      {isOpen && query.trim().length >= 2 && (
        <div
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl bg-white border border-slate-200 shadow-xl shadow-slate-900/10 overflow-hidden text-left"
        >
          {isLoading && suggestions.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary-600" />
              <span>Searching Help Center...</span>
            </div>
          ) : suggestions.length > 0 ? (
            <>
              <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/help/${item.slug}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors group"
                    >
                      <FileText
                        className="w-4 h-4 text-primary-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-slate-900 group-hover:text-primary-600 transition-colors">
                            <HelpHighlightText text={item.title} query={query} />
                          </p>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium">
                            {item.category.name}
                          </span>
                        </div>
                        {item.snippet && (
                          <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                            <HelpHighlightText text={item.snippet} query={query} />
                          </p>
                        )}
                      </div>
                      <ArrowRight
                        className="w-4 h-4 text-slate-300 group-hover:text-primary-600 shrink-0 mt-0.5 transition-colors"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  {totalMatches} matching {totalMatches === 1 ? "article" : "articles"}
                </span>
                <Link
                  href={searchAllHref}
                  onClick={() => setIsOpen(false)}
                  className="inline-flex items-center gap-1 font-semibold text-primary-600 hover:text-primary-700"
                >
                  <span>View all results</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </>
          ) : (
            <div className="p-5 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                No articles found for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-[11px] text-slate-500">
                Try a different keyword or{" "}
                <Link
                  href="/contact"
                  onClick={() => setIsOpen(false)}
                  className="text-primary-600 font-semibold hover:underline"
                >
                  contact Saviora support
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
