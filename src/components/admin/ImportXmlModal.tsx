"use client";

import React, { useState, useRef, useMemo } from "react";
import Link from "next/link";
import {
  FileCode2,
  UploadCloud,
  X,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Trash2,
  Folder,
  Tag,
  Globe,
  Image as ImageIcon,
  Loader2,
  Download,
  FileText,
  Sparkles,
  ExternalLink,
  Check,
} from "lucide-react";
import {
  MAX_XML_FILE_SIZE_BYTES,
  SAMPLE_BLOG_IMPORT_XML,
  normalizeTaxonomyKey,
  parseBlogPostsXml,
  slugifyBlogValue,
  type ParsedXmlPost,
} from "@/lib/blog/xml-import";

export interface TaxonomyOption {
  id: string;
  name: string;
  slug?: string;
}

export interface PopulatedBlogFormData {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  featuredImageAlt: string;
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  categoryIds: string[];
  tagIds: string[];
  updatedCategories?: TaxonomyOption[];
  updatedTags?: TaxonomyOption[];
  fileName: string;
  createdCategoryCount: number;
  createdTagCount: number;
}

interface BulkResultItem {
  index: number;
  title: string;
  slug: string;
  status: "success" | "failed";
  postId?: string;
  error?: string;
}

interface ImportXmlModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableCategories: TaxonomyOption[];
  availableTags: TaxonomyOption[];
  onPopulateForm: (data: PopulatedBlogFormData) => void;
  onTaxonomyUpdated: (
    categories: TaxonomyOption[],
    tags: TaxonomyOption[]
  ) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ImportXmlModal({
  isOpen,
  onClose,
  availableCategories,
  availableTags,
  onPopulateForm,
  onTaxonomyUpdated,
}: ImportXmlModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [fatalError, setFatalError] = useState("");
  const [parsedPosts, setParsedPosts] = useState<ParsedXmlPost[]>([]);
  const [existingDbSlugs, setExistingDbSlugs] = useState<Set<string>>(new Set());
  const [liveCategories, setLiveCategories] =
    useState<TaxonomyOption[]>(availableCategories);
  const [liveTags, setLiveTags] = useState<TaxonomyOption[]>(availableTags);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [createMissingTaxonomy, setCreateMissingTaxonomy] = useState(true);

  const [isValidatingServer, setIsValidatingServer] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [bulkReport, setBulkReport] = useState<{
    createdCount: number;
    failedCount: number;
    results: BulkResultItem[];
    createdCategoriesCount: number;
    createdTagsCount: number;
  } | null>(null);

  React.useEffect(() => {
    setLiveCategories(availableCategories);
  }, [availableCategories]);

  React.useEffect(() => {
    setLiveTags(availableTags);
  }, [availableTags]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isImporting) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isImporting, onClose]);

  const categoryMatchers = useMemo(() => {
    const names = new Set<string>();
    const slugs = new Set<string>();
    for (const c of liveCategories) {
      names.add(normalizeTaxonomyKey(c.name));
      slugs.add((c.slug || slugifyBlogValue(c.name)).toLowerCase());
    }
    return { names, slugs };
  }, [liveCategories]);

  const tagMatchers = useMemo(() => {
    const names = new Set<string>();
    const slugs = new Set<string>();
    for (const t of liveTags) {
      names.add(normalizeTaxonomyKey(t.name));
      slugs.add((t.slug || slugifyBlogValue(t.name)).toLowerCase());
    }
    return { names, slugs };
  }, [liveTags]);

  const isCategoryExisting = (name: string) => {
    const key = normalizeTaxonomyKey(name);
    const slug = slugifyBlogValue(name);
    return (
      categoryMatchers.names.has(key) ||
      (slug ? categoryMatchers.slugs.has(slug) : false)
    );
  };

  const isTagExisting = (name: string) => {
    const key = normalizeTaxonomyKey(name);
    const slug = slugifyBlogValue(name);
    return (
      tagMatchers.names.has(key) || (slug ? tagMatchers.slugs.has(slug) : false)
    );
  };

  const activePostsForTaxonomy = useMemo(() => {
    if (parsedPosts.length === 1) return parsedPosts;
    return parsedPosts.filter((p) => selectedIndices.includes(p.index));
  }, [parsedPosts, selectedIndices]);

  const { missingCategories, missingTags } = useMemo(() => {
    const missCats = new Map<string, string>();
    const missTags = new Map<string, string>();

    for (const p of activePostsForTaxonomy) {
      for (const c of p.categories) {
        if (!isCategoryExisting(c)) {
          const k = normalizeTaxonomyKey(c);
          if (!missCats.has(k)) missCats.set(k, c);
        }
      }
      for (const t of p.tags) {
        if (!isTagExisting(t)) {
          const k = normalizeTaxonomyKey(t);
          if (!missTags.has(k)) missTags.set(k, t);
        }
      }
    }

    return {
      missingCategories: Array.from(missCats.values()),
      missingTags: Array.from(missTags.values()),
    };
  }, [activePostsForTaxonomy, categoryMatchers, tagMatchers]);

  if (!isOpen) return null;

  const resetFileState = () => {
    setSelectedFile(null);
    setFatalError("");
    setActionError("");
    setParsedPosts([]);
    setExistingDbSlugs(new Set());
    setSelectedIndices([]);
    setBulkReport(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const processXmlFile = async (file: File) => {
    setFatalError("");
    setActionError("");
    setBulkReport(null);
    setParsedPosts([]);
    setSelectedIndices([]);
    setExistingDbSlugs(new Set());

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".xml")) {
      setSelectedFile({ name: file.name, size: file.size });
      setFatalError("Unsupported file format. Please upload a valid .xml file.");
      return;
    }

    if (file.size === 0) {
      setSelectedFile({ name: file.name, size: file.size });
      setFatalError("The uploaded XML file is empty.");
      return;
    }

    if (file.size > MAX_XML_FILE_SIZE_BYTES) {
      setSelectedFile({ name: file.name, size: file.size });
      setFatalError("XML file exceeds the maximum allowed size of 5 MB.");
      return;
    }

    setSelectedFile({ name: file.name, size: file.size });

    try {
      const text = await file.text();
      const result = parseBlogPostsXml(text);

      if (result.fatalError) {
        setFatalError(result.fatalError);
        return;
      }

      setParsedPosts(result.posts);

      setIsValidatingServer(true);
      try {
        const slugsToCheck = result.posts.map((p) => p.slug).filter(Boolean);
        const res = await fetch("/api/admin/blog/import-xml", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "check-duplicates",
            slugs: slugsToCheck,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          const dupSet = new Set<string>(data.existingSlugs || []);
          setExistingDbSlugs(dupSet);
          if (Array.isArray(data.categories)) setLiveCategories(data.categories);
          if (Array.isArray(data.tags)) setLiveTags(data.tags);

          const defaultSelected = result.posts
            .filter((p) => p.isValid && !dupSet.has(p.slug))
            .map((p) => p.index);
          setSelectedIndices(defaultSelected);
        } else {
          setSelectedIndices(
            result.posts.filter((p) => p.isValid).map((p) => p.index)
          );
        }
      } catch {
        setSelectedIndices(
          result.posts.filter((p) => p.isValid).map((p) => p.index)
        );
      } finally {
        setIsValidatingServer(false);
      }
    } catch {
      setFatalError("Unable to read the selected XML file.");
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processXmlFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processXmlFile(file);
    }
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_BLOG_IMPORT_XML], {
      type: "application/xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "saviora-blog-import-sample.xml";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const populateSinglePostIntoForm = async (post: ParsedXmlPost) => {
    if (!post.isValid) return;

    setIsImporting(true);
    setActionError("");

    try {
      const res = await fetch("/api/admin/blog/import-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "sync-taxonomy",
          categoryNames: post.categories,
          tagNames: post.tags,
          createMissing: createMissingTaxonomy,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to sync categories and tags.");
      }

      if (Array.isArray(data.allCategories) && Array.isArray(data.allTags)) {
        onTaxonomyUpdated(data.allCategories, data.allTags);
      }

      onPopulateForm({
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        featuredImage: post.featuredImage,
        featuredImageAlt: post.imageAlt,
        seoTitle: post.seoTitle,
        metaDescription: post.metaDescription,
        canonicalUrl: post.canonicalUrl,
        categoryIds: data.categoryIds || [],
        tagIds: data.tagIds || [],
        updatedCategories: data.allCategories,
        updatedTags: data.allTags,
        fileName: selectedFile?.name || "import.xml",
        createdCategoryCount: data.createdCategories?.length || 0,
        createdTagCount: data.createdTags?.length || 0,
      });

      onClose();
    } catch (err: any) {
      setActionError(err.message || "Failed to import post into form.");
    } finally {
      setIsImporting(false);
    }
  };

  const handleBulkImportSelected = async () => {
    const postsToImport = parsedPosts.filter(
      (p) => selectedIndices.includes(p.index) && p.isValid
    );
    if (postsToImport.length === 0) {
      setActionError("Please select at least one valid post to import.");
      return;
    }

    setIsImporting(true);
    setActionError("");

    try {
      const res = await fetch("/api/admin/blog/import-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "bulk-create",
          createMissingTaxonomy,
          posts: postsToImport.map((p) => ({
            index: p.index,
            title: p.title,
            slug: p.slug,
            excerpt: p.excerpt,
            content: p.content,
            featuredImage: p.featuredImage,
            imageAlt: p.imageAlt,
            categories: p.categories,
            tags: p.tags,
            seoTitle: p.seoTitle,
            metaDescription: p.metaDescription,
            canonicalUrl: p.canonicalUrl,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Bulk XML import failed.");
      }

      if (Array.isArray(data.allCategories) && Array.isArray(data.allTags)) {
        onTaxonomyUpdated(data.allCategories, data.allTags);
      }

      const createdSlugs = (data.results || [])
        .filter((r: BulkResultItem) => r.status === "success")
        .map((r: BulkResultItem) => r.slug);
      if (createdSlugs.length > 0) {
        setExistingDbSlugs((prev) => new Set([...prev, ...createdSlugs]));
      }

      setBulkReport({
        createdCount: data.createdCount || 0,
        failedCount: data.failedCount || 0,
        results: data.results || [],
        createdCategoriesCount: data.createdCategories?.length || 0,
        createdTagsCount: data.createdTags?.length || 0,
      });
    } catch (err: any) {
      setActionError(err.message || "Unexpected error during bulk import.");
    } finally {
      setIsImporting(false);
    }
  };

  const togglePostSelection = (index: number) => {
    setSelectedIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const validNonDuplicateIndices = parsedPosts
    .filter((p) => p.isValid && !existingDbSlugs.has(p.slug))
    .map((p) => p.index);

  const isMultiPost = parsedPosts.length > 1;
  const singlePost = parsedPosts.length === 1 ? parsedPosts[0] : null;
  const singlePostIsDuplicate = singlePost
    ? existingDbSlugs.has(singlePost.slug)
    : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-xml-modal-title"
      onClick={() => {
        if (!isImporting) onClose();
      }}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileCode2 className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="import-xml-modal-title"
                className="text-sm sm:text-base font-bold text-slate-900 truncate"
              >
                Import Blog Post from XML
              </h2>
              <p className="text-[11px] text-slate-500">
                Upload a structured .xml file to populate the form or bulk-create drafts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
              title="Download a sample Saviora blog XML file"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Sample XML</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Close XML import modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml,text/xml,application/xml"
            onChange={handleFileInputChange}
            className="hidden"
          />

          {/* Dropzone or Selected File Bar */}
          {!selectedFile ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`p-8 sm:p-10 rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-3 ${
                isDragging
                  ? "border-emerald-500 bg-emerald-50/70"
                  : "border-slate-300 bg-slate-50/60 hover:border-emerald-400 hover:bg-emerald-50/30"
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  <span className="text-emerald-600">Choose an XML file</span> or drag &amp; drop here
                </p>
                <p className="text-xs text-slate-500">
                  Supports single or multiple &lt;post&gt; entries &bull; .xml up to 5 MB
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    fatalError
                      ? "bg-rose-100 text-rose-600"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  <FileCode2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-bold text-slate-900 truncate max-w-[260px] sm:max-w-sm">
                      {selectedFile.name}
                    </p>
                    <span className="text-[11px] text-slate-400">
                      {formatBytes(selectedFile.size)}
                    </span>
                  </div>
                  <p className="text-[11px] mt-0.5">
                    {fatalError ? (
                      <span className="text-rose-600 font-medium">Validation failed</span>
                    ) : isValidatingServer ? (
                      <span className="text-slate-500 inline-flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" /> Checking slugs &amp; categories...
                      </span>
                    ) : bulkReport ? (
                      <span className="text-emerald-700 font-medium">
                        Import completed ({bulkReport.createdCount} created, {bulkReport.failedCount} failed)
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-medium">
                        Detected {parsedPosts.length}{" "}
                        {parsedPosts.length === 1 ? "blog post" : "blog posts"} ready for preview
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isImporting}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={resetFileState}
                  disabled={isImporting}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-semibold text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          )}

          {/* Fatal XML Syntax / Validation Error */}
          {fatalError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Could not parse XML file</p>
                <p className="text-rose-700 leading-relaxed">{fatalError}</p>
              </div>
            </div>
          )}

          {actionError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Bulk Import Results Summary */}
          {bulkReport && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      XML Bulk Import Finished
                    </p>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      Created <strong>{bulkReport.createdCount}</strong> draft{" "}
                      {bulkReport.createdCount === 1 ? "post" : "posts"}
                      {bulkReport.failedCount > 0
                        ? ` • ${bulkReport.failedCount} skipped/failed`
                        : ""}
                      {bulkReport.createdCategoriesCount > 0 ||
                      bulkReport.createdTagsCount > 0
                        ? ` • Added ${bulkReport.createdCategoriesCount} new categories & ${bulkReport.createdTagsCount} new tags`
                        : ""}
                    </p>
                  </div>
                </div>
                <Link
                  href="/admin/blog"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                >
                  <span>Go to Blog Posts</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                {bulkReport.results.map((r) => (
                  <div
                    key={`${r.index}-${r.slug}`}
                    className="p-3 flex items-center justify-between gap-3 text-xs bg-white"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {r.status === "success" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {r.title}
                        </p>
                        {r.status === "success" ? (
                          <p className="text-[11px] text-emerald-700">
                            Saved as Draft &bull; /blog/{r.slug}
                          </p>
                        ) : (
                          <p className="text-[11px] text-rose-600">{r.error}</p>
                        )}
                      </div>
                    </div>
                    {r.status === "success" && r.postId && (
                      <Link
                        href={`/admin/blog/${r.postId}/edit`}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold whitespace-nowrap transition-colors"
                      >
                        Edit Post
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Missing Categories / Tags Creation Toggle */}
          {!bulkReport &&
            parsedPosts.length > 0 &&
            (missingCategories.length > 0 || missingTags.length > 0) && (
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={createMissingTaxonomy}
                    onChange={(e) => setCreateMissingTaxonomy(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-amber-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div className="text-xs">
                    <p className="font-semibold text-amber-950">
                      Create missing categories and tags automatically
                    </p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      {missingCategories.length > 0 && (
                        <span>
                          New categories ({missingCategories.length}):{" "}
                          <strong>{missingCategories.join(", ")}</strong>
                        </span>
                      )}
                      {missingCategories.length > 0 && missingTags.length > 0 && " • "}
                      {missingTags.length > 0 && (
                        <span>
                          New tags ({missingTags.length}):{" "}
                          <strong>{missingTags.join(", ")}</strong>
                        </span>
                      )}
                    </p>
                  </div>
                </label>
              </div>
            )}

          {/* SINGLE POST PREVIEW */}
          {!bulkReport && singlePost && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-900">
                    Extracted Post Preview
                  </span>
                </div>
                {singlePost.isValid ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" /> Valid XML Post
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-semibold">
                    <AlertCircle className="w-3 h-3" /> {singlePost.errors.length} Error(s)
                  </span>
                )}
              </div>

              <div className="p-4 space-y-4 text-xs">
                {singlePost.errors.length > 0 && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 space-y-1">
                    {singlePost.errors.map((err, i) => (
                      <p key={i} className="flex items-center gap-1.5 font-medium">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {err}
                      </p>
                    ))}
                  </div>
                )}

                {singlePostIsDuplicate && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      A blog post with slug <strong>/blog/{singlePost.slug}</strong> already exists in Saviora. You can still load this into the form and customize the URL slug before saving.
                    </span>
                  </div>
                )}

                {singlePost.warnings.length > 0 && (
                  <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/80 text-amber-800 space-y-1">
                    {singlePost.warnings.map((w, i) => (
                      <p key={i} className="flex items-center gap-1.5 text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" /> {w}
                      </p>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Post Title &amp; Slug
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {singlePost.title || (
                      <span className="text-rose-500 italic">Missing Title</span>
                    )}
                  </p>
                  <p className="text-[11px] font-mono text-emerald-700">
                    /blog/{singlePost.slug || "—"}
                  </p>
                </div>

                {singlePost.excerpt && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Short Excerpt
                    </p>
                    <p className="text-slate-600 leading-relaxed">{singlePost.excerpt}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-semibold text-slate-500">Categories</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {singlePost.categories.length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-semibold text-slate-500">Tags</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {singlePost.tags.length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-semibold text-slate-500">Content Words</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {
                        singlePost.content
                          .replace(/<[^>]+>/g, " ")
                          .trim()
                          .split(/\s+/)
                          .filter(Boolean).length
                      }
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-[10px] font-semibold text-slate-500">SEO Fields</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {
                        [
                          singlePost.seoTitle,
                          singlePost.metaDescription,
                          singlePost.canonicalUrl,
                        ].filter(Boolean).length
                      }
                      /3
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                      <Folder className="w-3.5 h-3.5 text-emerald-600" /> Categories
                    </p>
                    {singlePost.categories.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {singlePost.categories.map((cat) => {
                          const exists = isCategoryExisting(cat);
                          return (
                            <span
                              key={cat}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                exists
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                  : "bg-amber-50 border-amber-200 text-amber-800"
                              }`}
                            >
                              {cat}
                              {!exists && " (New)"}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">None specified</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-indigo-600" /> Tags
                    </p>
                    {singlePost.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {singlePost.tags.map((tag) => {
                          const exists = isTagExisting(tag);
                          return (
                            <span
                              key={tag}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                exists
                                  ? "bg-indigo-50 border-indigo-200 text-indigo-800"
                                  : "bg-amber-50 border-amber-200 text-amber-800"
                              }`}
                            >
                              #{tag}
                              {!exists && " (New)"}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">None specified</p>
                    )}
                  </div>
                </div>

                {(singlePost.featuredImage ||
                  singlePost.seoTitle ||
                  singlePost.metaDescription ||
                  singlePost.canonicalUrl) && (
                  <div className="pt-3 border-t border-slate-100 space-y-2 text-[11px] text-slate-600">
                    {singlePost.featuredImage && (
                      <p className="flex items-center gap-1.5 truncate">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="font-semibold text-slate-700">Image:</span>
                        <span className="truncate">{singlePost.featuredImage}</span>
                      </p>
                    )}
                    {singlePost.seoTitle && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="font-semibold text-slate-700">SEO Title:</span>
                        <span className="truncate">{singlePost.seoTitle}</span>
                      </p>
                    )}
                    {singlePost.canonicalUrl && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-semibold text-slate-700">Canonical:</span>
                        <span className="truncate">{singlePost.canonicalUrl}</span>
                      </p>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Confirming will populate all form fields and set status to{" "}
                    <strong>Draft</strong> — nothing will be published automatically.
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* MULTIPLE POSTS PREVIEW */}
          {!bulkReport && isMultiPost && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Detected {parsedPosts.length} Posts in XML File
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Select posts to bulk-import as Drafts, or click &ldquo;Load in Form&rdquo; on any single post.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIndices(validNonDuplicateIndices)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    Select All Valid ({validNonDuplicateIndices.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIndices([])}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-600 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {parsedPosts.map((post) => {
                  const isDupInDb = existingDbSlugs.has(post.slug);
                  const canBulkSelect = post.isValid && !isDupInDb;
                  const isChecked = selectedIndices.includes(post.index);

                  return (
                    <div
                      key={post.index}
                      className={`p-3.5 flex items-start justify-between gap-3 transition-colors ${
                        isChecked ? "bg-emerald-50/40" : "bg-white hover:bg-slate-50/60"
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          disabled={!canBulkSelect}
                          onClick={() => togglePostSelection(post.index)}
                          aria-label={`Select ${post.title || "post"}`}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            !canBulkSelect
                              ? "bg-slate-100 border-slate-200 cursor-not-allowed opacity-60"
                              : isChecked
                              ? "bg-emerald-600 border-emerald-600 text-white cursor-pointer"
                              : "bg-white border-slate-300 hover:border-emerald-500 cursor-pointer"
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-bold text-slate-900 truncate max-w-md">
                              {post.title || "(Missing Title)"}
                            </p>
                            {isDupInDb && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
                                Already Exists
                              </span>
                            )}
                            {!post.isValid && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-semibold">
                                Invalid
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-500 font-mono truncate">
                            /blog/{post.slug || "—"} &bull; {post.categories.length}{" "}
                            {post.categories.length === 1 ? "category" : "categories"} &bull;{" "}
                            {post.tags.length} {post.tags.length === 1 ? "tag" : "tags"}
                          </p>

                          {post.errors.length > 0 && (
                            <p className="text-[11px] text-rose-600 font-medium">
                              {post.errors.join(" ")}
                            </p>
                          )}
                          {isDupInDb && post.isValid && (
                            <p className="text-[11px] text-amber-700">
                              Skipped from bulk import to prevent duplicate slug.
                            </p>
                          )}
                        </div>
                      </div>

                      {post.isValid && (
                        <button
                          type="button"
                          disabled={isImporting}
                          onClick={() => populateSinglePostIntoForm(post)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 text-[11px] font-semibold text-slate-700 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Load in Form
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg p-2.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Bulk-imported posts are created safely as <strong>Drafts</strong> and will never be published automatically.
                </span>
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            {bulkReport ? "Close" : "Cancel"}
          </button>

          {!bulkReport && singlePost && (
            <button
              type="button"
              disabled={!singlePost.isValid || isImporting || isValidatingServer}
              onClick={() => populateSinglePostIntoForm(singlePost)}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isImporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>
                {isImporting ? "Importing..." : "Confirm & Populate Form"}
              </span>
            </button>
          )}

          {!bulkReport && isMultiPost && (
            <button
              type="button"
              disabled={
                selectedIndices.length === 0 || isImporting || isValidatingServer
              }
              onClick={handleBulkImportSelected}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isImporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UploadCloud className="w-4 h-4" />
              )}
              <span>
                {isImporting
                  ? "Importing Posts..."
                  : `Import ${selectedIndices.length} Selected as Draft${
                      selectedIndices.length === 1 ? "" : "s"
                    }`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
