import React from "react";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth/session";
import { HelpCategoriesClient } from "./HelpCategoriesClient";

export const dynamic = "force-dynamic";

export default async function AdminHelpCategoriesPage() {
  const currentAdmin = await getAdminSession();
  if (!currentAdmin) return null;

  const categories = await prisma.helpCategory.findMany({
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { articles: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Help Center Categories
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Organize Help Center sections, icons, display order, visibility, and safe article reassignment.
        </p>
      </div>

      <HelpCategoriesClient
        initialCategories={JSON.parse(JSON.stringify(categories))}
      />
    </div>
  );
}
