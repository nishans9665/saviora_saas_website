"use client";

import React, { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Play, CheckCircle2, ShieldCheck, X, Sparkles, ArrowRight } from "lucide-react";
import heroMobileImg from "@/assets/hero/saviora-mobile-ss.png";
import heroLaptopImg from "@/assets/hero/saviora-laptop-screen-2.png";
import googlePlayBadgeImg from "@/assets/hero/google-play.png";

export function Hero() {
  const [isDemoOpen, setIsDemoOpen] = useState(false);

  return (
    <section className="relative pt-22 sm:pt-24 lg:pt-22 xl:pt-24 pb-12 lg:pb-16 overflow-hidden bg-gradient-to-b from-white via-white via-80% to-[#F8FAFC] dark:from-slate-950 dark:via-slate-950 dark:to-slate-950">

      {/* Subtle Full-Bleed Background Radial Glow (no hard box edges) */}
      <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-0" aria-hidden="true">
        <div className="absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(34,197,94,0.09),transparent_70%)] dark:bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(34,197,94,0.13),transparent_70%)]" />
        <div className="absolute -top-12 -left-24 w-[480px] h-[480px] bg-emerald-400/8 dark:bg-emerald-500/10 rounded-full blur-[120px]" />
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 xl:gap-16 items-center">

          {/* ==================================================== */}
          {/* LEFT COLUMN: Headline, copy, CTAs & Trust Badges */}
          {/* ==================================================== */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-5 xl:col-span-5 text-center lg:text-left flex flex-col items-center lg:items-start lg:pr-4 xl:pr-6"
          >
            {/* Top Pill Badge */}
            <div className="inline-flex items-center gap-2 py-1.5 px-3.5 rounded-full bg-white/90 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-medium border border-slate-200/90 dark:border-slate-700/80 shadow-2xs mb-6 sm:mb-7">
              <Sparkles className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 flex-shrink-0" />
              <span>Smart Personal Finance &amp; Budget Tracking</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-3xl sm:text-4xl lg:text-[34px] xl:text-[46px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15] mb-6 sm:mb-7">
              Take Control of Your <br className="hidden sm:inline" />
              Money with{" "}
              <span className="text-[#22c55e] dark:text-emerald-400 relative inline-block">
                Saviora
                <svg className="absolute -bottom-2 left-0 w-full h-3 text-[#ee9229]" viewBox="0 0 100 20" preserveAspectRatio="none">
                  <path d="M0 15 Q 50 0, 100 15" stroke="#ee9229" strokeWidth="4" fill="none" strokeLinecap="round" />
                </svg>
              </span>
            </h1>

            {/* Supporting Subtitle */}
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-8 sm:mb-9 max-w-lg lg:max-w-[420px] xl:max-w-lg font-normal">
              Track income and expenses, plan monthly budgets, monitor savings goals, and achieve your financial goals with a simple, all-in-one app.
            </p>

            {/* Primary CTA Buttons Row */}
            <div className="flex flex-col sm:flex-row items-center gap-3.5 sm:gap-4 mb-6 sm:mb-7 w-full sm:w-auto">
              {/* Start Free on Web Primary Button */}
              <a
                href="https://cloud.saviora.app/register"
                target="_blank"
                rel="noopener noreferrer"
                className="group h-[46px] sm:h-[50px] w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#16a34a] hover:bg-[#15803d] text-white px-6 sm:px-7 rounded-xl font-semibold text-sm sm:text-[15px] shadow-md shadow-emerald-500/25 hover:shadow-lg hover:shadow-emerald-500/35 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap"
              >
                <span>Start Free on Web</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </a>

              {/* See How It Works Button */}
              <button
                type="button"
                onClick={() => setIsDemoOpen(true)}
                className="h-[46px] sm:h-[50px] w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-800 shadow-2xs hover:shadow-xs px-5 sm:px-6 rounded-xl font-semibold text-sm transition-all duration-200 hover:scale-[1.02] cursor-pointer whitespace-nowrap"
              >
                <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-[#16a34a] dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                  <Play className="w-3 h-3 fill-emerald-600 dark:fill-emerald-400 ml-0.5" />
                </span>
                <span>See How It Works</span>
              </button>
            </div>

            {/* Secondary Row: Existing Google Play Store Button */}
            <div className="flex items-center justify-center lg:justify-start gap-3.5 mb-7 sm:mb-8">
              <a
                href="https://play.google.com/store/apps/details?id=com.saviora.finance&pcampaignid=web_share"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] drop-shadow-sm flex-shrink-0 cursor-pointer"
                aria-label="Get it on Google Play"
              >
                <Image
                  src={googlePlayBadgeImg}
                  alt="Get Saviora Personal Finance App on Google Play"
                  width={505}
                  height={148}
                  priority
                  className="h-[40px] sm:h-[42px] w-auto object-contain select-none"
                />
              </a>
              <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                Also on Android
              </span>
            </div>

            {/* Trust Badges Row */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>No credit card required</span>
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>90 days Pro access</span>
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>Secure &amp; private</span>
              </span>
            </div>
          </motion.div>

          {/* ==================================================== */}
          {/* RIGHT COLUMN: Mobile + Laptop Devices Smart View */}
          {/* ==================================================== */}
          <div className="lg:col-span-7 xl:col-span-7 relative flex items-center justify-center lg:justify-end mt-6 lg:mt-0 lg:pl-4 xl:pl-6">
            {/* Soft Airy Radial Backdrop Glow (fades fully to transparent well inside bounds) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[440px] sm:w-[640px] md:w-[740px] lg:w-[720px] xl:w-[860px] h-[380px] sm:h-[540px] md:h-[620px] lg:h-[600px] xl:h-[680px] rounded-full blur-2xl bg-[radial-gradient(circle_at_50%_50%,rgba(34,197,94,0.11)_0%,rgba(238,146,41,0.05)_38%,transparent_68%)] dark:bg-[radial-gradient(circle_at_50%_50%,rgba(34,197,94,0.15)_0%,rgba(238,146,41,0.05)_38%,transparent_68%)] pointer-events-none -z-0"
            />

            {/* Anchored Composite Stage: Laptop Primary + Angled Foreground Phone */}
            <div className="relative z-10 w-full max-w-[380px] sm:max-w-[540px] md:max-w-[640px] lg:max-w-[600px] xl:max-w-[720px] 2xl:max-w-[780px] mx-auto lg:ml-auto lg:mr-0">
              {/* Step 1 — Right-to-Left Smooth Entrance: Laptop Financial Dashboard */}
              <motion.div
                initial={{ opacity: 0, x: 110, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                whileHover={{
                  x: -4,
                  y: -5,
                  scale: 1.015,
                  transition: { type: "spring", stiffness: 240, damping: 20 },
                }}
                transition={{
                  duration: 0.9,
                  delay: 0.15,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative z-10 w-full drop-shadow-[0_28px_45px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_28px_45px_rgba(0,0,0,0.48)] will-change-transform cursor-pointer"
              >
                <Image
                  src={heroLaptopImg}
                  alt="Saviora web dashboard showing income vs expenses chart, monthly budget progress, recent transactions, and savings goals"
                  width={2272}
                  height={1806}
                  sizes="(max-width: 640px) 380px, (max-width: 768px) 540px, (max-width: 1024px) 640px, (max-width: 1280px) 600px, 760px"
                  priority
                  className="w-full h-auto object-contain select-none pointer-events-none"
                />
              </motion.div>

              {/* Step 2 — Foreground Phone: Angled Cleanly Above Left Laptop Trackpad */}
              <motion.div
                initial={{ opacity: 0, y: 28, x: -14, rotate: -13, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, x: 0, rotate: -9, scale: 1 }}
                whileHover={{
                  y: -8,
                  rotate: -6,
                  scale: 1.03,
                  transition: { type: "spring", stiffness: 260, damping: 18 },
                }}
                transition={{
                  duration: 0.8,
                  delay: 0.4,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute z-20 left-[-5%] sm:left-[-9.5%] bottom-[13%] w-[38%] drop-shadow-[0_22px_34px_rgba(15,23,42,0.24)] dark:drop-shadow-[0_22px_34px_rgba(0,0,0,0.58)] will-change-transform cursor-pointer"
              >
                <Image
                  src={heroMobileImg}
                  alt="Saviora Android mobile app displaying monthly balance, income, expenses, savings goals, and financial health score"
                  width={1752}
                  height={2336}
                  sizes="(max-width: 640px) 145px, (max-width: 768px) 205px, (max-width: 1024px) 245px, (max-width: 1280px) 230px, 295px"
                  priority
                  className="w-full h-auto object-contain select-none pointer-events-none"
                />
              </motion.div>
            </div>
          </div>

        </div>
      </div>

      {/* Interactive Demo Showcase Video Modal */}
      <AnimatePresence>
        {isDemoOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 backdrop-blur-md"
            onClick={() => setIsDemoOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-5 py-3.5 sm:px-6 sm:py-4 border-b border-slate-800 bg-slate-950/80">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  </div>
                  <span className="text-xs text-slate-300 font-semibold hidden sm:inline-block">Saviora Product Demo &amp; Overview</span>
                </div>
                <button
                  onClick={() => setIsDemoOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* YouTube Video Container */}
              <div className="relative w-full aspect-video bg-black overflow-hidden">
                <iframe
                  className="w-full h-full border-0"
                  src="https://www.youtube.com/embed/BrjOOE1rbAU?autoplay=1&si=gZUQOXvrGPaSN7e3"
                  title="Saviora - YouTube video player"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
