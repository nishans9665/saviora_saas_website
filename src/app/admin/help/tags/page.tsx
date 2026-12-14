import React from "react";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth/session";
import { HelpTagsClient } from "./HelpTagsClient";

export const dynamic = "force-dynamic";

export default async function AdminHelpTagsPage() {
  const currentAdmin = await getAdminSession();
  if (!currentAdmin) return null;

  const tags = await prisma.helpTag.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { articles: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Help Center Tags
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Create, edit, and organize reusable tags to improve Help Center search and related article matching.
        </p>
      </div>

      <HelpTagsClient initialTags={JSON.parse(JSON.stringify(tags))} />
    </div>
  );
}
