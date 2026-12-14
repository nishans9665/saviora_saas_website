import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth/session";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";
import { HelpArticleForm } from "@/components/admin/HelpArticleForm";

export const dynamic = "force-dynamic";

export default async function EditHelpArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const currentAdmin = await getAdminSession();
  if (!currentAdmin) return null;

  await publishDueScheduledHelpArticles();
  const { id } = await params;

  const [article, categories, tags] = await Promise.all([
    prisma.helpArticle.findUnique({
      where: { id },
      include: { tags: true },
    }),
    prisma.helpCategory.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    prisma.helpTag.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  if (!article) {
    notFound();
  }

  return (
    <HelpArticleForm
      initialData={JSON.parse(JSON.stringify(article))}
      categories={JSON.parse(JSON.stringify(categories))}
      tags={JSON.parse(JSON.stringify(tags))}
      isEditMode={true}
    />
  );
}
