import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export interface TocHeading {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

export function slugifyHelp(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function calculateReadingTime(htmlContent: string): number {
  const plain = stripHtmlToText(htmlContent);
  if (!plain) return 1;
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Extracts H1, H2, and H3 headings from sanitized HTML and injects deterministic,
 * unique id attributes so the article sidebar Table of Contents links jump cleanly.
 */
export function extractHeadingsAndInjectIds(sanitizedHtml: string): {
  html: string;
  headings: TocHeading[];
} {
  if (!sanitizedHtml) {
    return { html: "", headings: [] };
  }

  const headings: TocHeading[] = [];
  const usedIds = new Set<string>();

  const html = sanitizedHtml.replace(
    /<h([1-3])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (fullMatch, levelStr: string, rawAttrs: string, innerHtml: string) => {
      const level = parseInt(levelStr, 10) as 1 | 2 | 3;
      const text = stripHtmlToText(innerHtml);
      if (!text) return fullMatch;

      const baseId = slugifyHelp(text) || `section-${headings.length + 1}`;
      let uniqueId = baseId;
      let counter = 2;
      while (usedIds.has(uniqueId)) {
        uniqueId = `${baseId}-${counter}`;
        counter += 1;
      }
      usedIds.add(uniqueId);
      headings.push({ id: uniqueId, text, level });

      // Replace existing id if present, otherwise inject one
      if (/\bid\s*=/i.test(rawAttrs)) {
        const updatedAttrs = rawAttrs.replace(/\bid\s*=\s*["'][^"']*["']/i, `id="${uniqueId}"`);
        return `<h${level}${updatedAttrs}>${innerHtml}</h${level}>`;
      }
      return `<h${level} id="${uniqueId}"${rawAttrs}>${innerHtml}</h${level}>`;
    }
  );

  return { html, headings };
}

/**
 * Automatically publishes any SCHEDULED Help Center articles whose scheduledAt <= now.
 */
export async function publishDueScheduledHelpArticles(options?: {
  shouldRevalidate?: boolean;
}): Promise<number> {
  const shouldRevalidate = Boolean(options?.shouldRevalidate);

  try {
    const now = new Date();
    const due = await prisma.helpArticle.findMany({
      where: {
        status: "SCHEDULED",
        scheduledAt: { lte: now },
      },
      select: {
        id: true,
        slug: true,
        scheduledAt: true,
        category: { select: { slug: true } },
      },
    });

    if (due.length === 0) return 0;

    const publishedSlugs: string[] = [];
    const affectedCategorySlugs = new Set<string>();

    await Promise.all(
      due.map(async (article) => {
        const result = await prisma.helpArticle.updateMany({
          where: { id: article.id, status: "SCHEDULED" },
          data: {
            status: "PUBLISHED",
            publishedAt: article.scheduledAt ?? now,
            scheduledAt: null,
          },
        });
        if (result.count > 0) {
          publishedSlugs.push(article.slug);
          if (article.category?.slug) {
            affectedCategorySlugs.add(article.category.slug);
          }
        }
      })
    );

    if (shouldRevalidate && publishedSlugs.length > 0) {
      try {
        revalidatePath("/help");
        revalidatePath("/sitemap.xml");
        for (const slug of publishedSlugs) {
          revalidatePath(`/help/${slug}`);
        }
        for (const catSlug of affectedCategorySlugs) {
          revalidatePath(`/help/category/${catSlug}`);
        }
      } catch {
        // Ignore revalidation errors outside route handlers
      }
    }

    return publishedSlugs.length;
  } catch (error) {
    console.error("Failed to publish due scheduled help articles:", error);
    return 0;
  }
}

export interface HelpSearchResultItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  snippet: string;
  readingTime: number;
  isFeatured: boolean;
  publishedAt: string | null;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
    icon: string;
  };
  tags: Array<{ id: string; name: string; slug: string }>;
  score: number;
}

export interface HelpSearchResponse {
  query: string;
  results: HelpSearchResultItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function buildMatchedSnippet(
  excerpt: string | null,
  content: string,
  tokens: string[]
): string {
  const plainExcerpt = excerpt?.trim() || "";
  const plainContent = stripHtmlToText(content);

  if (plainExcerpt) {
    const lowerEx = plainExcerpt.toLowerCase();
    if (tokens.some((t) => lowerEx.includes(t))) {
      return plainExcerpt.length > 180
        ? `${plainExcerpt.slice(0, 177)}...`
        : plainExcerpt;
    }
  }

  // Locate first token match in body text for contextual snippet
  const lowerContent = plainContent.toLowerCase();
  let matchIdx = -1;
  for (const token of tokens) {
    const idx = lowerContent.indexOf(token);
    if (idx >= 0 && (matchIdx === -1 || idx < matchIdx)) {
      matchIdx = idx;
    }
  }

  if (matchIdx >= 0) {
    const start = Math.max(0, matchIdx - 55);
    const end = Math.min(plainContent.length, start + 185);
    const prefix = start > 0 ? "..." : "";
    const suffix = end < plainContent.length ? "..." : "";
    return `${prefix}${plainContent.slice(start, end).trim()}${suffix}`;
  }

  if (plainExcerpt) {
    return plainExcerpt.length > 180
      ? `${plainExcerpt.slice(0, 177)}...`
      : plainExcerpt;
  }

  return plainContent.length > 180
    ? `${plainContent.slice(0, 177)}...`
    : plainContent;
}

/**
 * Relevance-ranked MySQL-compatible Help Center search across:
 * title, excerpt, content, category name, and tags.
 * Strictly returns ONLY PUBLISHED articles inside active categories.
 */
export async function searchHelpArticles(options: {
  query: string;
  categorySlug?: string;
  page?: number;
  limit?: number;
}): Promise<HelpSearchResponse> {
  const normalizedQuery = options.query.trim().replace(/\s+/g, " ");
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(30, Math.max(1, options.limit || 10));

  if (!normalizedQuery) {
    return {
      query: "",
      results: [],
      pagination: { page, limit, total: 0, totalPages: 0 },
    };
  }

  await publishDueScheduledHelpArticles();

  const lowerQuery = normalizedQuery.toLowerCase();
  const stopWords = new Set([
    "a",
    "an",
    "the",
    "is",
    "are",
    "to",
    "of",
    "in",
    "on",
    "for",
    "and",
    "or",
    "with",
    "my",
    "your",
    "do",
    "i",
  ]);
  const rawTokens = lowerQuery.split(" ").filter((t) => t.length >= 2);
  const meaningfulTokens = rawTokens.filter((t) => !stopWords.has(t));
  const tokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens.length > 0 ? rawTokens : [lowerQuery];

  const tokenConditions = tokens.map((token) => ({
    OR: [
      { title: { contains: token } },
      { excerpt: { contains: token } },
      { content: { contains: token } },
      { category: { name: { contains: token } } },
      { tags: { some: { tag: { name: { contains: token } } } } },
    ],
  }));

  const where: any = {
    status: "PUBLISHED",
    category: {
      isActive: true,
      ...(options.categorySlug ? { slug: options.categorySlug } : {}),
    },
    OR: [
      { title: { contains: normalizedQuery } },
      { excerpt: { contains: normalizedQuery } },
      { content: { contains: normalizedQuery } },
      { category: { name: { contains: normalizedQuery } } },
      { tags: { some: { tag: { name: { contains: normalizedQuery } } } } },
      ...tokenConditions,
    ],
  };

  const candidates = await prisma.helpArticle.findMany({
    where,
    take: 120,
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      readingTime: true,
      isFeatured: true,
      publishedAt: true,
      updatedAt: true,
      category: {
        select: { id: true, name: true, slug: true, icon: true },
      },
      tags: {
        include: {
          tag: { select: { id: true, name: true, slug: true } },
        },
      },
    },
  });

  const scored: HelpSearchResultItem[] = candidates
    .map((article) => {
      const titleLower = article.title.toLowerCase();
      const excerptLower = (article.excerpt || "").toLowerCase();
      const contentLower = stripHtmlToText(article.content).toLowerCase();
      const categoryLower = article.category.name.toLowerCase();
      const tagNamesLower = article.tags.map((t) => t.tag.name.toLowerCase());

      let score = 0;

      // Exact phrase bonuses
      if (titleLower === lowerQuery) score += 120;
      else if (titleLower.includes(lowerQuery)) score += 65;

      if (excerptLower.includes(lowerQuery)) score += 30;
      if (categoryLower.includes(lowerQuery)) score += 25;
      if (tagNamesLower.some((tn) => tn.includes(lowerQuery))) score += 28;
      if (contentLower.includes(lowerQuery)) score += 18;

      // Per-token partial & word-boundary scoring
      let matchedTokens = 0;
      for (const token of tokens) {
        let tokenMatched = false;
        if (titleLower.includes(token)) {
          score += 22;
          tokenMatched = true;
        }
        if (excerptLower.includes(token)) {
          score += 11;
          tokenMatched = true;
        }
        if (categoryLower.includes(token)) {
          score += 10;
          tokenMatched = true;
        }
        if (tagNamesLower.some((tn) => tn.includes(token))) {
          score += 12;
          tokenMatched = true;
        }
        if (contentLower.includes(token)) {
          score += 6;
          tokenMatched = true;
        }
        if (tokenMatched) matchedTokens += 1;
      }

      // Bonus if all meaningful keywords match
      if (tokens.length > 1 && matchedTokens === tokens.length) {
        score += 25;
      }

      // Small boost for featured articles on tie
      if (article.isFeatured) {
        score += 4;
      }

      return {
        id: article.id,
        title: article.title,
        slug: article.slug,
        excerpt: article.excerpt,
        snippet: buildMatchedSnippet(article.excerpt, article.content, tokens),
        readingTime: article.readingTime,
        isFeatured: article.isFeatured,
        publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
        updatedAt: article.updatedAt.toISOString(),
        category: article.category,
        tags: article.tags.map((t) => t.tag),
        score,
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return dateB - dateA;
    });

  const total = scored.length;
  const totalPages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const paginated = scored.slice(start, start + limit);

  return {
    query: normalizedQuery,
    results: paginated,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}
