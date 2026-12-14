import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth/session";
import { publishDueScheduledHelpArticles } from "@/lib/help/helpers";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  FileEdit,
  FolderOpen,
  Plus,
  ThumbsUp,
  ExternalLink,
  Clock,
  Tag,
  ArrowRight,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminHelpOverviewPage() {
  const currentAdmin = await getAdminSession();
  if (!currentAdmin) return null;

  await publishDueScheduledHelpArticles();

  const [
    totalArticles,
    publishedArticles,
    draftArticles,
    scheduledArticles,
    totalCategories,
    totalTags,
    viewsAgg,
    helpfulCount,
    totalFeedbackCount,
    recentArticles,
  ] = await Promise.all([
    prisma.helpArticle.count(),
    prisma.helpArticle.count({ where: { status: "PUBLISHED" } }),
    prisma.helpArticle.count({ where: { status: "DRAFT" } }),
    prisma.helpArticle.count({ where: { status: "SCHEDULED" } }),
    prisma.helpCategory.count(),
    prisma.helpTag.count(),
    prisma.helpArticle.aggregate({ _sum: { viewCount: true } }),
    prisma.helpArticleFeedback.count({ where: { isHelpful: true } }),
    prisma.helpArticleFeedback.count(),
    prisma.helpArticle.findMany({
      take: 8,
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { name: true, slug: true } },
      },
    }),
  ]);

  const totalViews = viewsAgg._sum.viewCount || 0;
  const helpfulPercent =
    totalFeedbackCount > 0
      ? Math.round((helpfulCount / totalFeedbackCount) * 100)
      : null;

  const stats = [
    {
      label: "Total Articles",
      value: totalArticles,
      sub: `${scheduledArticles} scheduled`,
      icon: BookOpen,
      color: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      label: "Published",
      value: publishedArticles,
      sub: "Live on /help",
      icon: CheckCircle2,
      color: "bg-teal-50 text-teal-600 border-teal-100",
    },
    {
      label: "Drafts",
      value: draftArticles,
      sub: "In progress",
      icon: FileEdit,
      color: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      label: "Categories",
      value: totalCategories,
      sub: `${totalTags} tags`,
      icon: FolderOpen,
      color: "bg-sky-50 text-sky-600 border-sky-100",
    },
    {
      label: "Total Views",
      value: totalViews.toLocaleString(),
      sub: "Public article reads",
      icon: Eye,
      color: "bg-indigo-50 text-indigo-600 border-indigo-100",
    },
    {
      label: "Helpful Rating",
      value: helpfulPercent !== null ? `${helpfulPercent}%` : "—",
      sub:
        totalFeedbackCount > 0
          ? `${helpfulCount}/${totalFeedbackCount} positive`
          : "No ratings yet",
      icon: ThumbsUp,
      color: "bg-violet-50 text-violet-600 border-violet-100",
    },
  ];

  const getStatusBadge = (st: string) => {
    switch (st) {
      case "PUBLISHED":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "DRAFT":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "SCHEDULED":
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
      default:
        return "bg-slate-100 text-slate-600 border-slate-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Help Center Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage knowledge base guides, categories, tags, views, and user helpfulness ratings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/help"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Public Help Center</span>
          </Link>
          <Link
            href="/admin/help/articles/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Help Article</span>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">
                {stat.label}
              </span>
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${stat.color}`}
              >
                <stat.icon className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-slate-900">{stat.value}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{stat.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/admin/help/articles"
          className="group p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 shadow-2xs hover:shadow-md transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                All Articles
              </p>
              <p className="text-xs text-slate-500">Create, edit, publish &amp; schedule</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
        </Link>

        <Link
          href="/admin/help/categories"
          className="group p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 shadow-2xs hover:shadow-md transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <FolderOpen className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                Categories ({totalCategories})
              </p>
              <p className="text-xs text-slate-500">Icons, display order &amp; status</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
        </Link>

        <Link
          href="/admin/help/tags"
          className="group p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 shadow-2xs hover:shadow-md transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Tag className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                Tags ({totalTags})
              </p>
              <p className="text-xs text-slate-500">Organize &amp; improve search</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
        </Link>
      </div>

      {/* Recently Updated Articles */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Recently Updated Articles</h2>
          <Link
            href="/admin/help/articles"
            className="text-xs font-semibold text-emerald-600 hover:underline"
          >
            View all &rarr;
          </Link>
        </div>

        {recentArticles.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-semibold">
                <tr>
                  <th className="py-3 px-4">Article</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Views</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentArticles.map((art) => (
                  <tr key={art.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-semibold text-slate-900 truncate">{art.title}</p>
                      <p className="text-[11px] text-slate-400 truncate">/help/{art.slug}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{art.category.name}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${getStatusBadge(
                          art.status
                        )}`}
                      >
                        {art.status.charAt(0) + art.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">{art.viewCount}</td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {new Date(art.updatedAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/help/articles/${art.id}/edit`}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 font-semibold transition-colors"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">No Help Center articles yet</p>
            <p className="text-xs text-slate-500">
              Your 12 Help Center categories are ready. Create your first guide to populate /help.
            </p>
            <Link
              href="/admin/help/articles/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Create First Article
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
