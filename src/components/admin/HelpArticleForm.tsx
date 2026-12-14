"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Eye,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Globe,
  Image as ImageIcon,
  UploadCloud,
  Trash2,
  Tag,
  Folder,
  Star,
  Share2,
} from "lucide-react";

const RichTextEditor = dynamic(
  () => import("./editor/RichTextEditor").then((mod) => mod.RichTextEditor),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[420px] rounded-xl bg-slate-50 border border-slate-200 animate-pulse flex items-center justify-center text-xs text-slate-400 font-medium">
        Loading rich text editor...
      </div>
    ),
  }
);

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface TagOption {
  id: string;
  name: string;
  slug: string;
}

interface HelpArticleInitial {
  id?: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  categoryId: string;
  featuredImage?: string | null;
  imageAlt?: string | null;
  status: "DRAFT" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED";
  isFeatured?: boolean;
  publishedAt?: string | null;
  scheduledAt?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  canonicalUrl?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImage?: string | null;
  tags?: { tagId: string }[];
}

interface HelpArticleFormProps {
  initialData?: HelpArticleInitial;
  categories: CategoryOption[];
  tags: TagOption[];
  isEditMode?: boolean;
}

function toLocalDateTimeInput(dateInput?: string | Date | null): string {
  if (!dateInput) return "";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getDefaultSchedule(): string {
  const next = new Date(Date.now() + 60 * 60 * 1000);
  next.setMinutes(Math.ceil(next.getMinutes() / 15) * 15, 0, 0);
  return toLocalDateTimeInput(next);
}

export function HelpArticleForm({
  initialData,
  categories,
  tags,
  isEditMode = false,
}: HelpArticleFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState(initialData?.title || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [isSlugManual, setIsSlugManual] = useState(Boolean(initialData?.slug));
  const [excerpt, setExcerpt] = useState(initialData?.excerpt || "");
  const [content, setContent] = useState(initialData?.content || "");
  const [categoryId, setCategoryId] = useState(
    initialData?.categoryId || categories[0]?.id || ""
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(
    initialData?.tags?.map((t) => t.tagId) || []
  );

  const [featuredImage, setFeaturedImage] = useState(initialData?.featuredImage || "");
  const [imageAlt, setImageAlt] = useState(initialData?.imageAlt || "");
  const [imageMode, setImageMode] = useState<"upload" | "url">(
    initialData?.featuredImage ? "url" : "upload"
  );
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED">(
    initialData?.status || "DRAFT"
  );
  const [isFeatured, setIsFeatured] = useState(Boolean(initialData?.isFeatured));
  const [scheduledAt, setScheduledAt] = useState(
    toLocalDateTimeInput(initialData?.scheduledAt)
  );
  const [minDateTime, setMinDateTime] = useState("");

  // SEO & Open Graph
  const [metaTitle, setMetaTitle] = useState(initialData?.metaTitle || "");
  const [metaDescription, setMetaDescription] = useState(initialData?.metaDescription || "");
  const [canonicalUrl, setCanonicalUrl] = useState(initialData?.canonicalUrl || "");
  const [ogTitle, setOgTitle] = useState(initialData?.ogTitle || "");
  const [ogDescription, setOgDescription] = useState(initialData?.ogDescription || "");
  const [ogImage, setOgImage] = useState(initialData?.ogImage || "");

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    setMinDateTime(toLocalDateTimeInput(new Date()));
  }, []);

  useEffect(() => {
    if (!isSlugManual && title) {
      const derived = title
        .toLowerCase()
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");
      setSlug(derived);
    }
  }, [title, isSlugManual]);

  const toggleTag = (id: string) => {
    setSelectedTags((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleStatusSelect = (
    next: "DRAFT" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED"
  ) => {
    setStatus(next);
    if (next === "SCHEDULED" && !scheduledAt) {
      setScheduledAt(getDefaultSchedule());
    }
  };

  const handleUploadImage = async (file: File, target: "featured" | "og") => {
    setIsUploading(true);
    setErrorMessage("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Image upload failed.");
      if (target === "featured") {
        setFeaturedImage(data.url);
      } else {
        setOgImage(data.url);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to upload image.");
    } finally {
      setIsUploading(false);
    }
  };

  const submitArticle = async (
    overrideStatus?: "DRAFT" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED"
  ) => {
    setErrorMessage("");
    setSuccessMessage("");

    const finalStatus = overrideStatus || status;

    if (!title.trim()) {
      setErrorMessage("Article title is required.");
      return;
    }
    if (!categoryId) {
      setErrorMessage("Please select a Help Center category.");
      return;
    }
    if (!content.replace(/<[^>]+>/g, " ").trim()) {
      setErrorMessage("Article content is required.");
      return;
    }

    let scheduledAtIso: string | null = null;
    if (finalStatus === "SCHEDULED") {
      const schedValue = scheduledAt || getDefaultSchedule();
      const parsed = new Date(schedValue);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        setErrorMessage("Please select a future date and time to schedule this article.");
        return;
      }
      scheduledAtIso = parsed.toISOString();
      if (!scheduledAt) setScheduledAt(schedValue);
    }

    setIsSaving(true);
    try {
      const url = isEditMode
        ? `/api/admin/help/articles/${initialData?.id}`
        : "/api/admin/help/articles";
      const method = isEditMode ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim(),
          excerpt: excerpt.trim() || null,
          content,
          categoryId,
          tagIds: selectedTags,
          featuredImage: featuredImage.trim() || null,
          imageAlt: imageAlt.trim() || null,
          status: finalStatus,
          isFeatured,
          scheduledAt: scheduledAtIso,
          metaTitle: metaTitle.trim() || null,
          metaDescription: metaDescription.trim() || null,
          canonicalUrl: canonicalUrl.trim() || null,
          ogTitle: ogTitle.trim() || null,
          ogDescription: ogDescription.trim() || null,
          ogImage: ogImage.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save Help Center article.");
      }

      setStatus(finalStatus);
      setSuccessMessage(
        finalStatus === "PUBLISHED"
          ? "Help article published and live on /help!"
          : finalStatus === "SCHEDULED"
          ? "Help article scheduled successfully!"
          : isEditMode
          ? "Help article updated successfully!"
          : "Help article saved as draft!"
      );

      if (!isEditMode && data.article?.id) {
        setTimeout(() => {
          router.push(`/admin/help/articles/${data.article.id}/edit`);
        }, 900);
      } else {
        router.refresh();
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Unexpected error while saving article.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitArticle();
      }}
      className="space-y-6 max-w-6xl mx-auto pb-12"
    >
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/help/articles"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            title="Back to Help Articles"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {isEditMode ? "Edit Help Article" : "Create New Help Article"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Write guides, tutorials, and troubleshooting articles for the Saviora Help Center.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditMode && slug && (
            <a
              href={`/help/${slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{status === "PUBLISHED" ? "View Live" : "Preview Article"}</span>
            </a>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={() => submitArticle("DRAFT")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>

          {status === "SCHEDULED" ? (
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
              <span>Schedule Article</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => submitArticle("PUBLISHED")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{isEditMode && status === "PUBLISHED" ? "Update Published" : "Publish Article"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </span>
          {slug && (
            <a
              href={`/help/${slug}`}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              <span>Open on Help Center</span>
              <Eye className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column (2/3) */}
        <div className="lg:col-span-2 space-y-5">
          {/* Basic Information */}
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Article Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. How to Create Your First Monthly Budget"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">URL Slug</label>
                <button
                  type="button"
                  onClick={() => setIsSlugManual((v) => !v)}
                  className="text-[11px] font-semibold text-emerald-600 hover:underline cursor-pointer"
                >
                  {isSlugManual ? "Auto-generate from title" : "Edit manually"}
                </button>
              </div>
              <div className="flex items-center rounded-xl border border-slate-300 bg-slate-50 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500">
                <span className="px-3 text-xs text-slate-500 font-mono border-r border-slate-200">
                  /help/
                </span>
                <input
                  type="text"
                  value={slug}
                  readOnly={!isSlugManual}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="how-to-create-a-monthly-budget"
                  className="flex-1 px-3 py-2 text-xs font-mono text-emerald-700 bg-transparent focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Short Description / Excerpt
              </label>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                rows={2}
                placeholder="Brief summary shown in search results, category listings, and article headers..."
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Rich Text Editor */}
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2">
            <div>
              <h2 className="text-xs font-bold text-slate-900">
                Article Content <span className="text-rose-500">*</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Supports H1–H3 headings (auto-builds Table of Contents), lists, tables, images, callouts, video embeds, and HTML source.
              </p>
            </div>
            <RichTextEditor
              value={content}
              onChange={setContent}
              placeholder="Write clear, step-by-step instructions for Saviora users..."
              minHeight="440px"
            />
          </div>

          {/* SEO & Open Graph Settings */}
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
              <Globe className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">SEO &amp; Social Metadata</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custom SEO Title
                </label>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="Defaults to Article Title | Saviora Help Center"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Canonical URL
                </label>
                <input
                  type="url"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  placeholder="https://saviora.app/help/article-slug"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Meta Description
              </label>
              <textarea
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                rows={2}
                placeholder="Defaults to article excerpt..."
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Open Graph / Social Sharing</span>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Open Graph Title
                  </label>
                  <input
                    type="text"
                    value={ogTitle}
                    onChange={(e) => setOgTitle(e.target.value)}
                    placeholder="Optional social title"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Social Sharing Image URL
                  </label>
                  <input
                    type="text"
                    value={ogImage}
                    onChange={(e) => setOgImage(e.target.value)}
                    placeholder="https://saviora.app/images/og-image.png"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Open Graph Description
                </label>
                <textarea
                  value={ogDescription}
                  onChange={(e) => setOgDescription(e.target.value)}
                  rows={2}
                  placeholder="Optional social sharing description"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar (1/3) */}
        <div className="space-y-5">
          {/* Publishing Settings */}
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Publishing Settings
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => handleStatusSelect(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="DRAFT">Draft (Unpublished)</option>
                <option value="PUBLISHED">Published (Live on /help)</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="ARCHIVED">Archived (Hidden)</option>
              </select>
            </div>

            {status === "SCHEDULED" && (
              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                <label className="text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Schedule Publish Date &amp; Time *</span>
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  min={minDateTime || undefined}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required={status === "SCHEDULED"}
                  className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-[11px] text-indigo-800 flex items-start gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Automatically publishes at your selected local time.</span>
                </p>
              </div>
            )}

            {/* Featured Article Toggle */}
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer select-none">
              <div className="flex items-center gap-2">
                <Star
                  className={`w-4 h-4 ${
                    isFeatured ? "text-amber-500 fill-amber-400" : "text-slate-400"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-slate-900">Featured Article</p>
                  <p className="text-[10px] text-slate-500">
                    Highlight on Help Center homepage
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </label>
          </div>

          {/* Category Selection */}
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Folder className="w-3.5 h-3.5 text-emerald-600" />
                <span>Category *</span>
              </h3>
              <Link
                href="/admin/help/categories"
                className="text-[11px] text-emerald-600 font-semibold hover:underline"
              >
                Manage
              </Link>
            </div>

            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">Select a category...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Featured Image */}
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>Featured Image</span>
              </h3>
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px]">
                <button
                  type="button"
                  onClick={() => setImageMode("upload")}
                  className={`px-2 py-0.5 rounded-md cursor-pointer ${
                    imageMode === "upload" ? "bg-white font-semibold text-slate-900" : "text-slate-500"
                  }`}
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode("url")}
                  className={`px-2 py-0.5 rounded-md cursor-pointer ${
                    imageMode === "url" ? "bg-white font-semibold text-slate-900" : "text-slate-500"
                  }`}
                >
                  URL
                </button>
              </div>
            </div>

            {featuredImage && (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={featuredImage}
                  alt={imageAlt || "Featured preview"}
                  className="w-full h-36 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setFeaturedImage("")}
                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  title="Remove image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {imageMode === "upload" ? (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadImage(f, "featured");
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-400 bg-slate-50 text-xs text-slate-600 flex flex-col items-center gap-1.5 cursor-pointer"
                >
                  {isUploading ? (
                    <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                  ) : (
                    <UploadCloud className="w-5 h-5 text-emerald-600" />
                  )}
                  <span className="font-semibold text-emerald-700">
                    {isUploading ? "Uploading..." : "Choose image from PC"}
                  </span>
                </button>
              </div>
            ) : (
              <input
                type="text"
                value={featuredImage}
                onChange={(e) => setFeaturedImage(e.target.value)}
                placeholder="https://saviora.app/uploads/..."
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Image Alt Text
              </label>
              <input
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Describe image for SEO & accessibility"
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Tags Multi-Select */}
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-indigo-600" />
                <span>Tags</span>
              </h3>
              <Link
                href="/admin/help/tags"
                className="text-[11px] text-emerald-600 font-semibold hover:underline"
              >
                + Manage
              </Link>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => {
                const active = selectedTags.includes(tag.id);
                return (
                  <button
                    type="button"
                    key={tag.id}
                    onClick={() => toggleTag(tag.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-indigo-600 text-white font-semibold"
                        : "bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
