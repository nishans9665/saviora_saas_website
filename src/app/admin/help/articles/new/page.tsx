import React from "react";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth/session";
import { HelpArticleForm } from "@/components/admin/HelpArticleForm";

export const dynamic = "force-dynamic";

export default async function NewHelpArticlePage() {
  const currentAdmin = await getAdminSession();
  if (!currentAdmin) return null;

  const [categories, tags] = await Promise.all([
    prisma.helpCategory.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    prisma.helpTag.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  return (
    <HelpArticleForm
      categories={JSON.parse(JSON.stringify(categories))}
      tags={JSON.parse(JSON.stringify(tags))}
      isEditMode={false}
    />
  );
}
