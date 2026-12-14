"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  AlertTriangle,
  Loader2,
  UploadCloud,
  Eye,
  EyeOff,
} from "lucide-react";
import { HELP_ICON_OPTIONS, HelpCategoryIcon } from "@/lib/help/icons";

interface HelpCategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  displayOrder: number;
  isActive: boolean;
  _count: { articles: number };
}

export function HelpCategoriesClient({
  initialCategories,
}: {
  initialCategories: HelpCategoryItem[];
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("BookOpen");
  const [displayOrder, setDisplayOrder] = useState<number>(initialCategories.length + 1);
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingIcon, setIsUploadingIcon] = useState(false);
  const [error, setError] = useState("");
  const iconFileRef = useRef<HTMLInputElement>(null);

  // Reassignment modal when deleting category with articles
  const [deleteTarget, setDeleteTarget] = useState<HelpCategoryItem | null>(null);
  const [reassignToId, setReassignToId] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
    setIcon("BookOpen");
    setDisplayOrder(initialCategories.length + 1);
    setIsActive(true);
    setError("");
  };

  const startEdit = (cat: HelpCategoryItem) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || "");
    setIcon(cat.icon || "BookOpen");
    setDisplayOrder(cat.displayOrder);
    setIsActive(cat.isActive);
    setError("");
  };

  const handleUploadCustomIcon = async (file: File) => {
    setIsUploadingIcon(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Icon upload failed.");
      setIcon(data.url);
    } catch (err: any) {
      setError(err.message || "Failed to upload icon.");
    } finally {
      setIsUploadingIcon(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Category name is required.");
      return;
    }
    setIsSaving(true);
    setError("");

    try {
      const url = editingId
        ? `/api/admin/help/categories/${editingId}`
        : "/api/admin/help/categories";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim() || null,
          icon: icon.trim() || "BookOpen",
          displayOrder: Number(displayOrder) || 0,
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save category.");
      resetForm();
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Failed to save category.");
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActive = async (cat: HelpCategoryItem) => {
    await fetch(`/api/admin/help/categories/${cat.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    router.refresh();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget._count.articles > 0 && !reassignToId) {
      setError("Select a category to reassign existing articles before deleting.");
      return;
    }
    setIsDeleting(true);
    setError("");
    try {
      const qs =
        deleteTarget._count.articles > 0
          ? `?reassignTo=${encodeURIComponent(reassignToId)}`
          : "";
      const res = await fetch(
        `/api/admin/help/categories/${deleteTarget.id}${qs}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete category.");
      setDeleteTarget(null);
      setReassignToId("");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Could not delete category.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Create / Edit Category Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {editingId ? "Edit Category" : "Create New Category"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Category Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Budget Planning"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Slug (optional)
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="budget-planning"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Display Order
            </label>
            <input
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(parseInt(e.target.value || "0", 10))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Short overview shown on the Help Center card..."
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Icon Picker + Custom Upload */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">Category Icon</label>
            <input
              ref={iconFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadCustomIcon(f);
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={isUploadingIcon}
              onClick={() => iconFileRef.current?.click()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>{isUploadingIcon ? "Uploading..." : "Upload custom icon"}</span>
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {HELP_ICON_OPTIONS.slice(0, 15).map((opt) => {
              const Icon = opt.icon;
              const selected = icon === opt.key;
              return (
                <button
                  type="button"
                  key={opt.key}
                  onClick={() => setIcon(opt.key)}
                  title={opt.label}
                  className={`p-2 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                    selected
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:border-emerald-400"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-emerald-600"
          />
          <span>Active (visible on public Help Center)</span>
        </label>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : editingId ? (
            <Check className="w-4 h-4" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          <span>{editingId ? "Save Changes" : "Create Category"}</span>
        </button>
      </form>

      {/* Existing Categories Table */}
      <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            All Categories ({initialCategories.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {initialCategories.map((cat) => (
            <div
              key={cat.id}
              className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <HelpCategoryIcon icon={cat.icon} className="w-5 h-5" alt={cat.name} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {cat.name}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      Order #{cat.displayOrder}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {cat._count.articles} articles
                    </span>
                    {!cat.isActive && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    /help/category/{cat.slug}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleActive(cat)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                  title={cat.isActive ? "Disable category" : "Enable category"}
                >
                  {cat.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(cat)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                  title="Edit category"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(cat);
                    const fallback = initialCategories.find((c) => c.id !== cat.id);
                    setReassignToId(fallback?.id || "");
                  }}
                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                  title="Delete category"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Safe Delete / Reassign Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="p-2 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Delete &ldquo;{deleteTarget.name}&rdquo;?
                </h3>
                {deleteTarget._count.articles > 0 ? (
                  <p className="text-xs text-slate-600">
                    This category currently contains{" "}
                    <strong>{deleteTarget._count.articles}</strong> article(s). Choose another category to safely reassign them before deletion:
                  </p>
                ) : (
                  <p className="text-xs text-slate-600">
                    This category has no articles and can be safely deleted.
                  </p>
                )}
              </div>
            </div>

            {deleteTarget._count.articles > 0 && (
              <select
                value={reassignToId}
                onChange={(e) => setReassignToId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
              >
                <option value="">Select destination category...</option>
                {initialCategories
                  .filter((c) => c.id !== deleteTarget.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            )}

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
                disabled={
                  isDeleting ||
                  (deleteTarget._count.articles > 0 && !reassignToId)
                }
                onClick={confirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {deleteTarget._count.articles > 0
                    ? "Reassign & Delete"
                    : "Delete Category"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
