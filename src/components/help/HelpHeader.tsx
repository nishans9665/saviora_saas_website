"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, LifeBuoy } from "lucide-react";
import logoSaviora from "@/assets/logo/logo-saviora-web-tag.svg";

export function HelpHeader() {
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand + Help Center Label */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/" className="flex items-center shrink-0" aria-label="Saviora Home">
            <Image
              src={logoSaviora}
              alt="Saviora"
              width={140}
              height={42}
              unoptimized
              priority
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </Link>
          <span className="h-5 w-px bg-slate-200 hidden xs:inline-block" aria-hidden="true" />
          <Link
            href="/help"
            className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold tracking-tight hover:bg-emerald-100/70 transition-colors whitespace-nowrap"
          >
            Help Center
          </Link>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Help Center navigation" className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back to Saviora</span>
            <span className="sm:hidden">Website</span>
          </Link>

          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors whitespace-nowrap"
          >
            <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Contact Support</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
