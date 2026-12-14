import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminPermission } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import {
  isSafeHttpOrRelativeUrl,
  normalizeTaxonomyKey,
  sanitizeImportedHtml,
  slugifyBlogValue,
} from "@/lib/blog/xml-import";

interface ImportPostPayload {
  index?: number;
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  featuredImage?: string;
  imageAlt?: string;
  categories?: string[];
  tags?: string[];
  seoTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
}

async function resolveAndSyncTaxonomy(options: {
  categoryNames: string[];
  tagNames: string[];
  createMissing: boolean;
  adminId: string;
}) {
  const { categoryNames, tagNames, createMissing, adminId } = options;

  let existingCategories = await prisma.blogCategory.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });
  let existingTags = await prisma.blogTag.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });

  const catByName = new Map<string, { id: string; name: string; slug: string }>();
  const catBySlug = new Map<string, { id: string; name: string; slug: string }>();
  for (const c of existingCategories) {
    const key = normalizeTaxonomyKey(c.name);
    if (!catByName.has(key)) catByName.set(key, c);
    if (!catBySlug.has(c.slug.toLowerCase())) catBySlug.set(c.slug.toLowerCase(), c);
  }

  const tagByName = new Map<string, { id: string; name: string; slug: string }>();
  const tagBySlug = new Map<string, { id: string; name: string; slug: string }>();
  for (const t of existingTags) {
    const key = normalizeTaxonomyKey(t.name);
    if (!tagByName.has(key)) tagByName.set(key, t);
    if (!tagBySlug.has(t.slug.toLowerCase())) tagBySlug.set(t.slug.toLowerCase(), t);
  }

  const createdCategories: Array<{ id: string; name: string; slug: string }> = [];
  const createdTags: Array<{ id: string; name: string; slug: string }> = [];

  // Create missing categories if requested
  if (createMissing && categoryNames.length > 0) {
    const uniqueNames = Array.from(
      new Map(
        categoryNames
          .map((n) => n.trim())
          .filter(Boolean)
          .map((n) => [normalizeTaxonomyKey(n), n])
      ).values()
    );

    for (const name of uniqueNames) {
      const key = normalizeTaxonomyKey(name);
      const slug = slugifyBlogValue(name);
      if (!slug) continue;

      if (catByName.has(key) || catBySlug.has(slug)) {
        continue;
      }

      try {
        const created = await prisma.blogCategory.create({
          data: { name: name.slice(0, 100), slug: slug.slice(0, 100) },
          select: { id: true, name: true, slug: true },
        });
        catByName.set(key, created);
        catBySlug.set(created.slug.toLowerCase(), created);
        createdCategories.push(created);

        await logAuditEvent({
          adminUserId: adminId,
          action: "CREATE_CATEGORY",
          entityType: "BlogCategory",
          entityId: created.id,
          details: { name: created.name, source: "xml_import" },
        });
      } catch (err: any) {
        // Handle concurrent creation P2002 gracefully
        if (err?.code === "P2002") {
          const found = await prisma.blogCategory.findUnique({
            where: { slug: slug.slice(0, 100) },
            select: { id: true, name: true, slug: true },
          });
          if (found) {
            catByName.set(key, found);
            catBySlug.set(found.slug.toLowerCase(), found);
          }
        }
      }
    }
  }

  // Create missing tags if requested
  if (createMissing && tagNames.length > 0) {
    const uniqueNames = Array.from(
      new Map(
        tagNames
          .map((n) => n.trim())
          .filter(Boolean)
          .map((n) => [normalizeTaxonomyKey(n), n])
      ).values()
    );

    for (const name of uniqueNames) {
      const key = normalizeTaxonomyKey(name);
      const slug = slugifyBlogValue(name);
      if (!slug) continue;

      if (tagByName.has(key) || tagBySlug.has(slug)) {
        continue;
      }

      try {
        const created = await prisma.blogTag.create({
          data: { name: name.slice(0, 100), slug: slug.slice(0, 100) },
          select: { id: true, name: true, slug: true },
        });
        tagByName.set(key, created);
        tagBySlug.set(created.slug.toLowerCase(), created);
        createdTags.push(created);

        await logAuditEvent({
          adminUserId: adminId,
          action: "CREATE_TAG",
          entityType: "BlogTag",
          entityId: created.id,
          details: { name: created.name, source: "xml_import" },
        });
      } catch (err: any) {
        if (err?.code === "P2002") {
          const found = await prisma.blogTag.findUnique({
            where: { slug: slug.slice(0, 100) },
            select: { id: true, name: true, slug: true },
          });
          if (found) {
            tagByName.set(key, found);
            tagBySlug.set(found.slug.toLowerCase(), found);
          }
        }
      }
    }
  }

  if (createdCategories.length > 0) {
    existingCategories = await prisma.blogCategory.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    });
  }
  if (createdTags.length > 0) {
    existingTags = await prisma.blogTag.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    });
  }

  const resolveCategoryIds = (names: string[]): string[] => {
    const ids = new Set<string>();
    for (const raw of names) {
      const key = normalizeTaxonomyKey(raw);
      const slug = slugifyBlogValue(raw);
      const match = catByName.get(key) || (slug ? catBySlug.get(slug) : undefined);
      if (match) ids.add(match.id);
    }
    return Array.from(ids);
  };

  const resolveTagIds = (names: string[]): string[] => {
    const ids = new Set<string>();
    for (const raw of names) {
      const key = normalizeTaxonomyKey(raw);
      const slug = slugifyBlogValue(raw);
      const match = tagByName.get(key) || (slug ? tagBySlug.get(slug) : undefined);
      if (match) ids.add(match.id);
    }
    return Array.from(ids);
  };

  return {
    allCategories: existingCategories,
    allTags: existingTags,
    createdCategories,
    createdTags,
    resolveCategoryIds,
    resolveTagIds,
  };
}

export async function POST(request: Request) {
  try {
    const { admin, authorized } = await verifyAdminPermission("blog:write");
    if (!authorized || !admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const mode = body?.mode as "check-duplicates" | "sync-taxonomy" | "bulk-create";

    // 1. Pre-import check: identify existing slugs in DB to prevent duplicates
    if (mode === "check-duplicates") {
      const slugs: string[] = Array.isArray(body.slugs)
        ? body.slugs.map((s: unknown) => slugifyBlogValue(String(s || ""))).filter(Boolean)
        : [];

      const [existingPosts, categories, tags] = await Promise.all([
        slugs.length > 0
          ? prisma.blogPost.findMany({
              where: { slug: { in: slugs } },
              select: { id: true, slug: true, title: true, status: true },
            })
          : Promise.resolve([]),
        prisma.blogCategory.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true, slug: true },
        }),
        prisma.blogTag.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true, slug: true },
        }),
      ]);

      return NextResponse.json({
        success: true,
        existingSlugs: existingPosts.map((p) => p.slug),
        existingPosts,
        categories,
        tags,
      });
    }

    // 2. Single-post form population: match/create categories & tags before filling form
    if (mode === "sync-taxonomy") {
      const categoryNames: string[] = Array.isArray(body.categoryNames)
        ? body.categoryNames.map((v: unknown) => String(v || "").trim()).filter(Boolean)
        : [];
      const tagNames: string[] = Array.isArray(body.tagNames)
        ? body.tagNames.map((v: unknown) => String(v || "").trim()).filter(Boolean)
        : [];
      const createMissing = Boolean(body.createMissing);

      if (createMissing) {
        const { authorized: canManageTax } = await verifyAdminPermission("categories:manage");
        if (!canManageTax) {
          return NextResponse.json(
            { error: "You do not have permission to create new categories or tags." },
            { status: 403 }
          );
        }
      }

      const synced = await resolveAndSyncTaxonomy({
        categoryNames,
        tagNames,
        createMissing,
        adminId: admin.id,
      });

      return NextResponse.json({
        success: true,
        categoryIds: synced.resolveCategoryIds(categoryNames),
        tagIds: synced.resolveTagIds(tagNames),
        allCategories: synced.allCategories,
        allTags: synced.allTags,
        createdCategories: synced.createdCategories,
        createdTags: synced.createdTags,
      });
    }

    // 3. Multi-post bulk creation (creates each post safely as DRAFT, never auto-published)
    if (mode === "bulk-create") {
      const posts: ImportPostPayload[] = Array.isArray(body.posts) ? body.posts : [];
      const createMissingTaxonomy = Boolean(body.createMissingTaxonomy);

      if (posts.length === 0) {
        return NextResponse.json(
          { error: "No posts selected for import." },
          { status: 400 }
        );
      }

      if (posts.length > 100) {
        return NextResponse.json(
          { error: "You can bulk import up to 100 posts per XML file." },
          { status: 400 }
        );
      }

      if (createMissingTaxonomy) {
        const { authorized: canManageTax } = await verifyAdminPermission("categories:manage");
        if (!canManageTax) {
          return NextResponse.json(
            { error: "You do not have permission to create new categories or tags." },
            { status: 403 }
          );
        }
      }

      const allCatNames = posts.flatMap((p) => (Array.isArray(p.categories) ? p.categories : []));
      const allTagNames = posts.flatMap((p) => (Array.isArray(p.tags) ? p.tags : []));

      const synced = await resolveAndSyncTaxonomy({
        categoryNames: allCatNames,
        tagNames: allTagNames,
        createMissing: createMissingTaxonomy,
        adminId: admin.id,
      });

      const results: Array<{
        index: number;
        title: string;
        slug: string;
        status: "success" | "failed";
        postId?: string;
        error?: string;
      }> = [];

      const batchCreatedSlugs = new Set<string>();

      for (let i = 0; i < posts.length; i++) {
        const item = posts[i];
        const idx = typeof item.index === "number" ? item.index : i;
        const title = (item.title || "").trim();
        const rawSlug = (item.slug || "").trim();
        const cleanSlug = slugifyBlogValue(rawSlug || title);

        if (!title) {
          results.push({
            index: idx,
            title: "(Untitled Post)",
            slug: cleanSlug,
            status: "failed",
            error: "Post title is required.",
          });
          continue;
        }

        if (!cleanSlug) {
          results.push({
            index: idx,
            title,
            slug: "",
            status: "failed",
            error: "Unable to generate a valid URL slug.",
          });
          continue;
        }

        const { html: cleanContent } = sanitizeImportedHtml(item.content || "");
        const plainText = cleanContent.replace(/<[^>]+>/g, " ").trim();
        if (!plainText) {
          results.push({
            index: idx,
            title,
            slug: cleanSlug,
            status: "failed",
            error: "Article content is required.",
          });
          continue;
        }

        const featuredImage = (item.featuredImage || "").trim();
        if (featuredImage && !isSafeHttpOrRelativeUrl(featuredImage)) {
          results.push({
            index: idx,
            title,
            slug: cleanSlug,
            status: "failed",
            error: "Invalid featured image URL.",
          });
          continue;
        }

        const canonicalUrl = (item.canonicalUrl || "").trim();
        if (canonicalUrl && !isSafeHttpOrRelativeUrl(canonicalUrl)) {
          results.push({
            index: idx,
            title,
            slug: cleanSlug,
            status: "failed",
            error: "Invalid canonical URL.",
          });
          continue;
        }

        if (batchCreatedSlugs.has(cleanSlug)) {
          results.push({
            index: idx,
            title,
            slug: cleanSlug,
            status: "failed",
            error: `Duplicate slug "${cleanSlug}" in this XML import batch.`,
          });
          continue;
        }

        const existing = await prisma.blogPost.findUnique({
          where: { slug: cleanSlug },
          select: { id: true },
        });
        if (existing) {
          results.push({
            index: idx,
            title,
            slug: cleanSlug,
            status: "failed",
            error: `A blog post with slug "${cleanSlug}" already exists.`,
          });
          continue;
        }

        const categoryIds = synced.resolveCategoryIds(
          Array.isArray(item.categories) ? item.categories : []
        );
        const tagIds = synced.resolveTagIds(
          Array.isArray(item.tags) ? item.tags : []
        );

        try {
          const created = await prisma.blogPost.create({
            data: {
              title: title.slice(0, 255),
              slug: cleanSlug.slice(0, 255),
              excerpt: item.excerpt?.trim() || null,
              content: cleanContent,
              featuredImage: featuredImage ? featuredImage.slice(0, 512) : null,
              featuredImageAlt: item.imageAlt?.trim().slice(0, 255) || null,
              authorId: admin.id,
              status: "DRAFT", // Never auto-publish imported XML posts
              publishedAt: null,
              scheduledAt: null,
              seoTitle: item.seoTitle?.trim().slice(0, 255) || null,
              metaDescription: item.metaDescription?.trim() || null,
              canonicalUrl: canonicalUrl ? canonicalUrl.slice(0, 512) : null,
              categories:
                categoryIds.length > 0
                  ? {
                      create: categoryIds.map((categoryId) => ({
                        category: { connect: { id: categoryId } },
                      })),
                    }
                  : undefined,
              tags:
                tagIds.length > 0
                  ? {
                      create: tagIds.map((tagId) => ({
                        tag: { connect: { id: tagId } },
                      })),
                    }
                  : undefined,
            },
            select: { id: true, title: true, slug: true },
          });

          batchCreatedSlugs.add(cleanSlug);

          await logAuditEvent({
            adminUserId: admin.id,
            action: "CREATE_BLOG_POST",
            entityType: "BlogPost",
            entityId: created.id,
            details: {
              title: created.title,
              slug: created.slug,
              status: "DRAFT",
              source: "xml_import",
            },
          });

          results.push({
            index: idx,
            title: created.title,
            slug: created.slug,
            status: "success",
            postId: created.id,
          });
        } catch (err: any) {
          results.push({
            index: idx,
            title,
            slug: cleanSlug,
            status: "failed",
            error:
              err?.code === "P2002"
                ? `A blog post with slug "${cleanSlug}" already exists.`
                : "Database error while creating post.",
          });
        }
      }

      try {
        revalidatePath("/admin/blog");
      } catch {}

      const createdCount = results.filter((r) => r.status === "success").length;
      const failedCount = results.length - createdCount;

      return NextResponse.json({
        success: true,
        createdCount,
        failedCount,
        results,
        allCategories: synced.allCategories,
        allTags: synced.allTags,
        createdCategories: synced.createdCategories,
        createdTags: synced.createdTags,
      });
    }

    return NextResponse.json({ error: "Invalid import mode." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/blog/import-xml error:", error);
    return NextResponse.json(
      { error: "Failed to process XML import request." },
      { status: 500 }
    );
  }
}
