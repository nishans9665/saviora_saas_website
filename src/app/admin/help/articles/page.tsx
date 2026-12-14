import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth/session";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";
import { HelpArticlesTableClient } from "./HelpArticlesTableClient";
import { Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminHelpArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const currentAdmin = await getAdminSession();
  if (!currentAdmin) return null;

  await publishDueScheduledHelpArticles();

  const sp = await searchParams;
  const search = sp.search?.trim() || "";
  const status = sp.status || "ALL";
  const categoryId = sp.category || "";
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const limit = 12;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { slug: { contains: search } },
      { excerpt: { contains: search } },
    ];
  }
  if (status !== "ALL") {
    where.status = status;
  }
  if (categoryId) {
    where.categoryId = categoryId;
  }

  const [articles, total, categories] = await Promise.all([
    prisma.helpArticle.findMany({
      where,
      skip,
      take: limit,
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.helpArticle.count({ where }),
    prisma.helpCategory.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Help Center Articles
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, edit, publish, schedule, duplicate, archive, and organize knowledge base articles.
          </p>
        </div>

        <Link
          href="/admin/help/articles/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Help Article</span>
        </Link>
      </div>

      <HelpArticlesTableClient
        initialArticles={JSON.parse(JSON.stringify(articles))}
        categories={JSON.parse(JSON.stringify(categories))}
        totalArticles={total}
        currentPage={page}
        pageSize={limit}
      />
    </div>
  );
}
