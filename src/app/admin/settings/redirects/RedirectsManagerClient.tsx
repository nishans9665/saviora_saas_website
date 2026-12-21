"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Download,
  Edit2,
  ExternalLink,
  Globe,
  Loader2,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  AlertCircle,
  AlertTriangle,
  X,
} from "lucide-react";

interface RedirectItem {
  id: string;
  sourceHost: string;
  sourcePath: string;
  destinationUrl: string;
  redirectType: number;
  status: "ACTIVE" | "DISABLED";
  preserveQuery: boolean;
  notes: string | null;
  hitCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string } | null;
}

interface RedirectsManagerClientProps {
  initialRedirects: RedirectItem[];
  summary: {
    total: number;
    active: number;
    disabled: number;
    recent: number;
  };
  totalFiltered: number;
  currentPage: number;
  pageSize: number;
  cloudflareConfigured: boolean;
}

export function RedirectsManagerClient({
  initialRedirects,
  summary,
  totalFiltered,
  currentPage,
  pageSize,
  cloudflareConfigured,
}: RedirectsManagerClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.get("search") || "";
  const currentStatus = searchParams.get("status") || "ALL";
  const currentType = searchParams.get("type") || "ALL";
  const currentHost = searchParams.get("host") || "ALL";

  const [searchInput, setSearchInput] = useState(currentSearch);

  // Modal state (Add / Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RedirectItem | null>(null);
  const [sourceHost, setSourceHost] = useState<string>("*");
  const [sourceUrl, setSourceUrl] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [redirectType, setRedirectType] = useState<301 | 302 | 410>(301);
  const [status, setStatus] = useState<"ACTIVE" | "DISABLED">("ACTIVE");
  const [preserveQuery, setPreserveQuery] = useState(false);
  const [notes, setNotes] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [bannerWarnings, setBannerWarnings] = useState<string[]>([]);
  const [bannerSuccess, setBannerSuccess] = useState("");

  // Quick toggle / delete state
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RedirectItem | null>(null);

  // Cloudflare Edge Modal state
  const [cfModalOpen, setCfModalOpen] = useState(false);
  const [isSyncingCf, setIsSyncingCf] = useState(false);
  const [cfSyncResult, setCfSyncResult] = useState<{
    synced: boolean;
    configured: boolean;
    count: number;
    error?: string;
  } | null>(null);

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== "ALL") params.set(key, value);
    else params.delete(key);
    params.set("page", "1");
    router.push(`/admin/settings/redirects?${params.toString()}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateFilter("search", searchInput);
  };

  const openCreateModal = () => {
    setEditingRule(null);
    setSourceHost("*");
    setSourceUrl("");
    setDestinationUrl("");
    setRedirectType(301);
    setStatus("ACTIVE");
    setPreserveQuery(false);
    setNotes("");
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (rule: RedirectItem) => {
    setEditingRule(rule);
    setSourceHost(rule.sourceHost || "*");
    setSourceUrl(rule.sourcePath);
    setDestinationUrl(rule.destinationUrl);
    setRedirectType(
      rule.redirectType === 302 ? 302 : rule.redirectType === 410 ? 410 : 301
    );
    setStatus(rule.status);
    setPreserveQuery(rule.preserveQuery);
    setNotes(rule.notes || "");
    setFormError("");
    setModalOpen(true);
  };

  const handleSaveRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setIsSaving(true);

    try {
      const url = editingRule
        ? `/api/admin/redirects/${editingRule.id}`
        : "/api/admin/redirects";
      const method = editingRule ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceHost,
          sourceUrl,
          destinationUrl: redirectType === 410 ? "" : destinationUrl,
          redirectType,
          status,
          preserveQuery,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save redirect rule.");
      }

      setModalOpen(false);
      setBannerWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setBannerSuccess(
        editingRule
          ? "Redirect rule updated and edge/server cache refreshed."
          : "Redirect rule created and activated immediately."
      );
      router.refresh();
    } catch (err: any) {
      setFormError(err.message || "Unexpected error while saving redirect.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (rule: RedirectItem) => {
    setBusyId(rule.id);
    try {
      const nextStatus = rule.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
      const res = await fetch(`/api/admin/redirects/${rule.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setBannerSuccess(
          `Redirect "${rule.sourcePath}" is now ${
            nextStatus === "ACTIVE" ? "Active" : "Disabled"
          }.`
        );
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || "Could not update status.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch(`/api/admin/redirects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setBannerSuccess(`Deleted redirect "${deleteTarget.sourcePath}".`);
        setDeleteTarget(null);
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        alert(d.error || "Failed to delete redirect.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCloudflareSync = async () => {
    setIsSyncingCf(true);
    setCfSyncResult(null);
    try {
      const res = await fetch("/api/admin/redirects/cloudflare-sync", {
        method: "POST",
      });
      const data = await res.json();
      setCfSyncResult(data);
    } catch {
      setCfSyncResult({
        synced: false,
        configured: cloudflareConfigured,
        count: 0,
        error: "Network error while contacting Cloudflare sync endpoint.",
      });
    } finally {
      setIsSyncingCf(false);
    }
  };

  const totalPages = Math.ceil(totalFiltered / pageSize);

  const formatHostLabel = (host: string) =>
    host === "*" ? "saviora.app" : host;

  const getTypeBadge = (type: number) => {
    if (type === 301) {
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    }
    if (type === 302) {
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    }
    return "bg-rose-50 text-rose-700 border-rose-200";
  };

  const getTypeText = (type: number) => {
    if (type === 301) return "301 Permanent";
    if (type === 302) return "302 Temporary";
    return "410 Gone";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ArrowRightLeft className="w-6 h-6 text-emerald-600" />
            <span>URL Redirects (301 / 302 / 410)</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage server-side HTTP redirects, protect SEO rankings, and sync retired{" "}
            <code className="font-mono text-slate-700">dashboard.saviora.app</code> rules to Cloudflare Edge.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCfModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Cloud className="w-4 h-4 text-amber-500" />
            <span>Cloudflare Edge</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Redirect</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {bannerSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{bannerSuccess}</span>
          </span>
          <button
            type="button"
            onClick={() => setBannerSuccess("")}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {bannerWarnings.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
          {bannerWarnings.map((w, idx) => (
            <p key={idx} className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{w}</span>
            </p>
          ))}
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Redirects</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.total}</p>
          </div>
          <span className="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <ArrowRightLeft className="w-5 h-5" />
          </span>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Active Redirects</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{summary.active}</p>
          </div>
          <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </span>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Disabled Redirects</p>
            <p className="text-2xl font-extrabold text-slate-600 mt-1">{summary.disabled}</p>
          </div>
          <span className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <PauseCircle className="w-5 h-5" />
          </span>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Recently Created (7d)</p>
            <p className="text-2xl font-extrabold text-indigo-600 mt-1">{summary.recent}</p>
          </div>
          <span className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </span>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Pills */}
          {(["ALL", "ACTIVE", "DISABLED"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => updateFilter("status", st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                currentStatus === st
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {st === "ALL" ? "All Statuses" : st === "ACTIVE" ? "Active" : "Disabled"}
            </button>
          ))}

          {/* Redirect Type Select */}
          <select
            value={currentType}
            onChange={(e) => updateFilter("type", e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="ALL">All Types</option>
            <option value="301">301 Permanent</option>
            <option value="302">302 Temporary</option>
            <option value="410">410 Gone</option>
          </select>

          {/* Host Filter */}
          <select
            value={currentHost}
            onChange={(e) => updateFilter("host", e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="ALL">All Domains</option>
            <option value="*">saviora.app (Primary)</option>
            <option value="dashboard.saviora.app">dashboard.saviora.app</option>
            <option value="www.saviora.app">www.saviora.app</option>
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full lg:w-72">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search source or destination URL..."
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
        </form>
      </div>

      {/* Redirects Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Source URL (Old)</th>
                <th className="py-3 px-4">Destination URL (New)</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4">Updated</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {initialRedirects.length > 0 ? (
                initialRedirects.map((rule) => {
                  const isBusy = busyId === rule.id;
                  const testUrl =
                    rule.sourceHost === "*"
                      ? rule.sourcePath
                      : `https://${rule.sourceHost}${rule.sourcePath}`;

                  return (
                    <tr key={rule.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              rule.sourceHost === "dashboard.saviora.app"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {formatHostLabel(rule.sourceHost)}
                          </span>
                          {rule.preserveQuery && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 text-[10px] font-medium">
                              +?query
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-xs font-semibold text-slate-900 truncate mt-1">
                          {rule.sourcePath}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        {rule.redirectType === 410 ? (
                          <span className="text-[11px] italic text-rose-600 font-medium">
                            HTTP 410 Gone (permanently removed)
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5 font-mono text-xs text-emerald-700 truncate">
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{rule.destinationUrl}</span>
                          </div>
                        )}
                        {rule.notes && (
                          <p className="text-[10px] text-slate-400 truncate mt-0.5">
                            {rule.notes}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getTypeBadge(
                            rule.redirectType
                          )}`}
                        >
                          {getTypeText(rule.redirectType)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleStatus(rule)}
                          title="Click to toggle Active / Disabled"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                            rule.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              rule.status === "ACTIVE" ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          <span>{rule.status === "ACTIVE" ? "Active" : "Disabled"}</span>
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {new Date(rule.createdAt).toLocaleDateString()}
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {new Date(rule.updatedAt).toLocaleDateString()}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {rule.status === "ACTIVE" && rule.sourceHost === "*" && (
                            <a
                              href={testUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                              title="Test Redirect in New Tab"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(rule)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                            title="Edit Redirect"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(rule)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                            title="Delete Redirect"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                        <ArrowRightLeft className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        No URL redirects configured yet
                      </p>
                      <p className="text-xs text-slate-500">
                        Add 301 permanent redirects, 302 temporary redirects, or 410 Gone responses to keep your SEO clean when URLs move.
                      </p>
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Your First Redirect</span>
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {currentPage} of {totalPages} ({totalFiltered} matching)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => {
                  const p = new URLSearchParams(searchParams.toString());
                  p.set("page", String(currentPage - 1));
                  router.push(`/admin/settings/redirects?${p.toString()}`);
                }}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => {
                  const p = new URLSearchParams(searchParams.toString());
                  p.set("page", String(currentPage + 1));
                  router.push(`/admin/settings/redirects?${p.toString()}`);
                }}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Redirect Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isSaving) setModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {editingRule ? "Edit URL Redirect" : "Add New Redirect"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRedirect} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Source Host Selector */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Source Domain
                </label>
                <select
                  value={sourceHost}
                  onChange={(e) => setSourceHost(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="*">saviora.app (Primary Production Domain)</option>
                  <option value="dashboard.saviora.app">
                    dashboard.saviora.app (Retired Testing Subdomain – Cloudflare Edge)
                  </option>
                  <option value="www.saviora.app">www.saviora.app</option>
                </select>
              </div>

              {/* Source URL */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Source URL (Old URL) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="/old-free-tools or https://saviora.app/old-free-tools"
                  className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Accepts relative paths (<code>/old-page</code>) or full Saviora URLs. Trailing slashes are normalized automatically.
                </p>
              </div>

              {/* Redirect Type & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Redirect Type
                  </label>
                  <select
                    value={redirectType}
                    onChange={(e) =>
                      setRedirectType(Number(e.target.value) as 301 | 302 | 410)
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value={301}>301 – Permanent Redirect (SEO Recommended)</option>
                    <option value={302}>302 – Temporary Redirect</option>
                    <option value={410}>410 – Gone (Permanently Retired URL)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "ACTIVE" | "DISABLED")}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="ACTIVE">Active (Live Immediately)</option>
                    <option value="DISABLED">Disabled (Paused)</option>
                  </select>
                </div>
              </div>

              {/* Destination URL */}
              {redirectType !== 410 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Destination URL (New URL) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    placeholder="/free-tools or https://saviora.app/free-tools"
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Relative paths or trusted Saviora URLs (<code>saviora.app</code>,{" "}
                    <code>cloud.saviora.app</code>, <code>play.google.com</code>).
                  </p>
                </div>
              )}

              {/* Preserve Query Parameters */}
              {redirectType !== 410 && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveQuery}
                    onChange={(e) => setPreserveQuery(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <p className="font-semibold text-slate-800">
                      Preserve incoming query parameters
                    </p>
                    <p className="text-[11px] text-slate-500">
                      When enabled, query strings (e.g. <code>?utm_source=google</code>) are forwarded to the destination URL.
                    </p>
                  </div>
                </label>
              )}

              {/* Optional Note */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Admin Note (optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. GSC 404 cleanup or retired campaign URL"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingRule ? "Update Redirect" : "Save Redirect"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="p-2 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Delete Redirect Rule?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Remove redirect for{" "}
                  <code className="font-mono text-slate-900">{deleteTarget.sourcePath}</code>? This immediately stops redirecting visitors.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busyId === deleteTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Redirect</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cloudflare Edge & Retired Subdomain Modal */}
      {cfModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setCfModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-amber-500" />
                <h2 className="text-sm font-bold text-slate-900">
                  Cloudflare Edge Integration (dashboard.saviora.app)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCfModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-600">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                <p className="font-bold">Why Cloudflare Edge is required for dashboard.saviora.app</p>
                <p className="mt-1 leading-relaxed">
                  Because the old testing server for <code>dashboard.saviora.app</code> is disconnected, requests never reach this Next.js/MySQL server. Deploy the included Cloudflare Worker in{" "}
                  <code>cloudflare/redirect-worker/</code> so Cloudflare answers every{" "}
                  <code>dashboard.saviora.app/*</code> request directly at the edge with 301, 302, or 410 Gone.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href="/api/redirects/edge-manifest?format=cloudflare-csv"
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold transition-colors"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  <span>Export Cloudflare CSV</span>
                </a>

                <a
                  href="/api/redirects/edge-manifest"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold transition-colors"
                >
                  <Globe className="w-4 h-4 text-indigo-600" />
                  <span>View Edge JSON Manifest</span>
                </a>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">Push Rules to Cloudflare Workers KV</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {cloudflareConfigured
                        ? "Cloudflare KV credentials detected. Rules sync automatically on save or manually below."
                        : "Set CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, and CLOUDFLARE_KV_NAMESPACE_ID in .env to enable 1-click KV sync."}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSyncingCf}
                    onClick={handleCloudflareSync}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCf ? "animate-spin" : ""}`} />
                    <span>Sync Now</span>
                  </button>
                </div>

                {cfSyncResult && (
                  <div
                    className={`p-3 rounded-lg text-[11px] ${
                      cfSyncResult.synced
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                        : "bg-amber-50 border border-amber-200 text-amber-900"
                    }`}
                  >
                    {cfSyncResult.synced
                      ? `Synced ${cfSyncResult.count} active redirect rules to Cloudflare KV!`
                      : cfSyncResult.error}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
