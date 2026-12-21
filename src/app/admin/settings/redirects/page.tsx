import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, verifyAdminPermission } from "@/lib/auth/session";
import { isCloudflareKvConfigured } from "@/lib/redirects/cloudflare";
import { RedirectsManagerClient } from "./RedirectsManagerClient";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "URL Redirects (301/302) | Saviora Admin",
  robots: { index: false, follow: false },
};

export default async function AdminRedirectsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const currentAdmin = await getCurrentAdmin();
  if (!currentAdmin) {
    redirect("/login-admin");
  }

  const { authorized } = await verifyAdminPermission("settings:read");
  if (!authorized) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-rose-200 shadow-sm max-w-lg mx-auto mt-12">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Access Restricted</h2>
        <p className="text-slate-600 text-sm">
          You need Admin or Super Admin permissions to manage URL redirects.
        </p>
      </div>
    );
  }

  const sp = await searchParams;
  const search = sp.search?.trim() || "";
  const status = sp.status || "ALL";
  const typeParam = sp.type || "ALL";
  const hostParam = sp.host || "ALL";
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const limit = 15;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (search) {
    where.OR = [
      { sourcePath: { contains: search } },
      { destinationUrl: { contains: search } },
      { sourceHost: { contains: search } },
      { notes: { contains: search } },
    ];
  }
  if (status === "ACTIVE" || status === "DISABLED") {
    where.status = status;
  }
  if (typeParam === "301" || typeParam === "302" || typeParam === "410") {
    where.redirectType = parseInt(typeParam, 10);
  }
  if (hostParam !== "ALL") {
    where.sourceHost = hostParam;
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [redirects, totalFiltered, totalCount, activeCount, disabledCount, recentCount] =
    await Promise.all([
      prisma.urlRedirect.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: "desc" },
        include: {
          createdBy: { select: { id: true, name: true } },
        },
      }),
      prisma.urlRedirect.count({ where }),
      prisma.urlRedirect.count(),
      prisma.urlRedirect.count({ where: { status: "ACTIVE" } }),
      prisma.urlRedirect.count({ where: { status: "DISABLED" } }),
      prisma.urlRedirect.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    ]);

  return (
    <RedirectsManagerClient
      initialRedirects={JSON.parse(JSON.stringify(redirects))}
      summary={{
        total: totalCount,
        active: activeCount,
        disabled: disabledCount,
        recent: recentCount,
      }}
      totalFiltered={totalFiltered}
      currentPage={page}
      pageSize={limit}
      cloudflareConfigured={isCloudflareKvConfigured()}
    />
  );
}
