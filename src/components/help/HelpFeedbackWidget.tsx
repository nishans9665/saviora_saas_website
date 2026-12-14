"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ThumbsUp, ThumbsDown, CheckCircle2, LifeBuoy, Loader2 } from "lucide-react";

interface HelpFeedbackWidgetProps {
  articleId: string;
  initialHelpfulCount?: number;
}

export function HelpFeedbackWidget({
  articleId,
  initialHelpfulCount = 0,
}: HelpFeedbackWidgetProps) {
  const storageKey = `saviora_help_feedback_${articleId}`;
  const [voted, setVoted] = useState<"yes" | "no" | null>(null);
  const [helpfulCount, setHelpfulCount] = useState(initialHelpfulCount);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "yes" || saved === "no") {
        setVoted(saved);
      }
    } catch {}
  }, [storageKey]);

  const handleVote = async (isHelpful: boolean) => {
    if (voted || isSubmitting) return;
    setIsSubmitting(true);
    setError("");

    try {
      const res = await fetch(`/api/help/articles/${articleId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isHelpful }),
      });
      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await res.json()
        : null;
      if (!res.ok || !data) {
        throw new Error(
          data?.error || "Unable to submit feedback right now. Please try again."
        );
      }
      const choice = isHelpful ? "yes" : "no";
      setVoted(choice);
      if (typeof data.feedback?.helpful === "number") {
        setHelpfulCount(data.feedback.helpful);
      }
      try {
        window.localStorage.setItem(storageKey, choice);
      } catch {}
    } catch (err: any) {
      setError(err.message || "Could not submit feedback.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="article-feedback-heading"
      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-7 text-center"
    >
      {voted ? (
        <div className="space-y-3">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 mx-auto">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <h3 id="article-feedback-heading" className="text-base font-bold text-slate-900">
            Thank you for your feedback!
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {voted === "yes"
              ? "We’re glad this guide helped you get the most out of Saviora."
              : "Sorry this didn’t fully answer your question. Our support team is happy to help."}
          </p>
          {voted === "no" && (
            <div className="pt-1">
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold transition-colors"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                <span>Contact Support</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <h3 id="article-feedback-heading" className="text-base font-bold text-slate-900">
              Was this article helpful?
            </h3>
            {helpfulCount > 0 && (
              <p className="text-xs text-slate-500 mt-1">
                {helpfulCount} {helpfulCount === 1 ? "person" : "people"} found this helpful
              </p>
            )}
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleVote(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-sm font-semibold text-slate-800 hover:text-emerald-700 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ThumbsUp className="w-4 h-4 text-emerald-600" />
              )}
              <span>Yes</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleVote(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-sm font-semibold text-slate-800 hover:text-rose-700 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ThumbsDown className="w-4 h-4 text-rose-500" />
              )}
              <span>No</span>
            </button>
          </div>

          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
        </div>
      )}
    </section>
  );
}
