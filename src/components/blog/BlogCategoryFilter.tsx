"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menu, X, Check, Search, ChevronDown } from "lucide-react";

export interface BlogCategoryOption {
  id: string;
  name: string;
  slug: string;
  postCount: number;
}

interface BlogCategoryFilterProps {
  categories: BlogCategoryOption[];
  activeCategories: string[];
  searchQuery: string;
}

const MAX_VISIBLE_CATEGORIES = 6;

function buildBlogUrl(categorySlugs: string[], searchQuery: string): string {
  const params = new URLSearchParams();
  if (categorySlugs.length > 0) {
    params.set("category", categorySlugs.join(","));
  }
  if (searchQuery.trim()) {
    params.set("search", searchQuery.trim());
  }
  const qs = params.toString();
  return qs ? `/blog?${qs}` : "/blog";
}

export function BlogCategoryFilter({
  categories,
  activeCategories,
  searchQuery,
}: BlogCategoryFilterProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const visibleCategories = categories.slice(0, MAX_VISIBLE_CATEGORIES);
  const overflowCategories = categories.slice(MAX_VISIBLE_CATEGORIES);

  const selectedOverflowCategories = overflowCategories.filter((c) =>
    activeCategories.includes(c.slug)
  );
  const selectedOverflowCount = selectedOverflowCategories.length;

  // Close burger dropdown on outside click or Escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const toggleCategoryCheckbox = (slug: string) => {
    const nextSlugs = activeCategories.includes(slug)
      ? activeCategories.filter((s) => s !== slug)
      : [...activeCategories, slug];

    router.push(buildBlogUrl(nextSlugs, searchQuery), { scroll: false });
  };

  const clearOverflowCategories = () => {
    const overflowSet = new Set(overflowCategories.map((c) => c.slug));
    const nextSlugs = activeCategories.filter((s) => !overflowSet.has(s));
    router.push(buildBlogUrl(nextSlugs, searchQuery), { scroll: false });
  };

  const allArticlesUrl = buildBlogUrl([], searchQuery);

  return (
    <div className="mb-12 space-y-3">
      {/* Main Filter Row: Max 6 Categories + Burger Menu + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        {/* Category Pills + Overflow Burger Menu */}
        <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto">
          <Link
            href={allArticlesUrl}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              activeCategories.length === 0
                ? "bg-primary-600 text-white shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-primary-500"
            }`}
          >
            All Articles
          </Link>

          {visibleCategories.map((cat) => {
            const isActive = activeCategories.includes(cat.slug);
            const targetSlugs =
              isActive && activeCategories.length === 1 ? [] : [cat.slug];
            return (
              <Link
                key={cat.id}
                href={buildBlogUrl(targetSlugs, searchQuery)}
                rel="nofollow"
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-primary-600 text-white shadow-sm"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-primary-500"
                }`}
              >
                {cat.name}
              </Link>
            );
          })}

          {/* Burger Menu for Categories Beyond the 6 Visible Pills */}
          {overflowCategories.length > 0 && (
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="true"
                aria-label="More blog categories"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                  selectedOverflowCount > 0 || menuOpen
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-primary-500 text-primary-700 dark:text-primary-400 shadow-xs"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-primary-500"
                }`}
              >
                {menuOpen ? (
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Menu className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>More</span>
                {selectedOverflowCount > 0 ? (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-primary-600 text-white text-[10px] font-bold">
                    {selectedOverflowCount}
                  </span>
                ) : (
                  <ChevronDown
                    className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${
                      menuOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Additional categories"
                  className="absolute left-0 sm:left-auto sm:right-0 lg:left-0 top-full mt-2 w-64 sm:w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-40 overflow-hidden"
                >
                  {/* Dropdown Header */}
                  <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      More Categories ({overflowCategories.length})
                    </span>
                    {selectedOverflowCount > 0 && (
                      <button
                        type="button"
                        onClick={clearOverflowCategories}
                        className="text-[11px] font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Checkbox Category List */}
                  <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
                    {overflowCategories.map((cat) => {
                      const isChecked = activeCategories.includes(cat.slug);
                      return (
                        <label
                          key={cat.id}
                          className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs cursor-pointer select-none transition-colors ${
                            isChecked
                              ? "bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 font-semibold"
                              : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleCategoryCheckbox(cat.slug)}
                              className="peer sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500 peer-focus-visible:ring-offset-1 ${
                                isChecked
                                  ? "bg-primary-600 border-primary-600 text-white"
                                  : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                              }`}
                            >
                              {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <span className="truncate">{cat.name}</span>
                          </span>

                          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                            {cat.postCount}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {/* Footer */}
                  <div className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedOverflowCount > 0
                        ? `${selectedOverflowCount} selected`
                        : "Select one or more"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search Input */}
        <form action="/blog" method="GET" className="relative w-full lg:w-56 shrink-0">
          {activeCategories.length > 0 && (
            <input
              type="hidden"
              name="category"
              value={activeCategories.join(",")}
            />
          )}
          <input
            type="text"
            name="search"
            defaultValue={searchQuery}
            placeholder="Search articles..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2 pointer-events-none" />
        </form>
      </div>

      {/* Removable Chips for Selected Overflow Categories */}
      {selectedOverflowCategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Filtered by:
          </span>
          {selectedOverflowCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => toggleCategoryCheckbox(cat.slug)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
            >
              <span>{cat.name}</span>
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearOverflowCategories}
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline underline-offset-2 cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
