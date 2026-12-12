import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Layers,
  LifeBuoy,
  LogIn,
  Smartphone,
} from "lucide-react";
import { Navbar } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";

const GOOGLE_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.saviora.finance&pcampaignid=web_share";
const WEB_APP_LOGIN_URL = "https://cloud.saviora.app/login";

export const metadata: Metadata = {
  title: {
    absolute: "Page Not Found (404) | Saviora",
  },
  description:
    "The page you requested could not be found. Return to Saviora home, explore personal finance features, sign in to the web app, or contact support.",
  robots: {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  },
};

interface PathwayItem {
  title: string;
  description: string;
  href: string;
  external?: boolean;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  iconBg: string;
  iconColor: string;
  ariaLabel: string;
}

const GUIDED_PATHWAYS: PathwayItem[] = [
  {
    title: "Features",
    description: "Explore expense tracking, budgets, and savings goals.",
    href: "/features",
    icon: Layers,
    iconBg: "bg-emerald-50 border-emerald-100",
    iconColor: "text-emerald-600",
    ariaLabel: "Explore Saviora features including expense tracking, budgets, and savings goals",
  },
  {
    title: "Web App / Login",
    description: "Sign in to manage your finances online.",
    href: WEB_APP_LOGIN_URL,
    external: true,
    icon: LogIn,
    iconBg: "bg-sky-50 border-sky-100",
    iconColor: "text-sky-600",
    ariaLabel: "Open Saviora Web App and sign in to your account",
  },
  {
    title: "Android App",
    description: "Get the Saviora app on Google Play.",
    href: GOOGLE_PLAY_URL,
    external: true,
    icon: Smartphone,
    iconBg: "bg-amber-50 border-amber-100",
    iconColor: "text-amber-600",
    ariaLabel: "Download the Saviora Android app on Google Play",
  },
  {
    title: "Help & Support",
    description: "Report a broken link or contact our team.",
    href: "/contact",
    icon: LifeBuoy,
    iconBg: "bg-violet-50 border-violet-100",
    iconColor: "text-violet-600",
    ariaLabel: "Contact Saviora Help and Support or report a broken link",
  },
];

function BrokenCompassIllustration() {
  return (
    <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24">
      <div
        className="absolute inset-0 rounded-full bg-gradient-to-tr from-primary-500/15 via-emerald-100/60 to-amber-100/50 blur-xl"
        aria-hidden="true"
      />
      <svg
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative h-20 w-20 sm:h-24 sm:w-24"
        aria-hidden="true"
        focusable="false"
      >
        {/* Outer compass ring with subtle break */}
        <circle
          cx="48"
          cy="48"
          r="38"
          stroke="#CBD5E1"
          strokeWidth="2"
          strokeDasharray="190 14 22 12"
          strokeLinecap="round"
        />
        {/* Inner soft disc */}
        <circle cx="48" cy="48" r="30" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />

        {/* Cardinal tick marks */}
        <line x1="48" y1="14" x2="48" y2="20" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
        <line x1="48" y1="76" x2="48" y2="82" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
        <line x1="14" y1="48" x2="20" y2="48" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
        <line x1="76" y1="48" x2="82" y2="48" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />

        {/* Broken/detour dashed pathway */}
        <path
          d="M27 62 C33 56, 37 58, 41 53"
          stroke="#EE9229"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="3 4"
        />

        {/* Compass needle pointing toward valid pathway */}
        <polygon points="48,48 61,32 52,52" fill="#22C55E" />
        <polygon points="48,48 35,64 44,44" fill="#94A3B8" opacity="0.65" />

        {/* Center pivot */}
        <circle cx="48" cy="48" r="4" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />

        {/* Small off-route indicator badge */}
        <circle cx="72" cy="24" r="9" fill="#FFF7ED" stroke="#FDBA74" strokeWidth="1.5" />
        <path
          d="M69 21 L75 27 M75 21 L69 27"
          stroke="#EA580C"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />

      <main
        id="main-content"
        className="relative flex-1 flex flex-col justify-center overflow-hidden pt-32 pb-14 sm:pt-36 sm:pb-16 lg:pt-34 lg:pb-18"
      >
        {/* Subtle ambient fintech background glow */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[420px] bg-gradient-to-b from-emerald-50/70 via-white to-transparent"
          aria-hidden="true"
        />

        <div className="container relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {/* 404 Hero Section (Single-Column, Centered) */}
          <section
            aria-labelledby="not-found-heading"
            className="mx-auto max-w-2xl text-center"
          >
            <BrokenCompassIllustration />

            {/* Pill Badge */}
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold tracking-wide text-slate-600 shadow-xs">
              <span
                className="h-1.5 w-1.5 rounded-full bg-amber-500"
                aria-hidden="true"
              />
              <span>404 Error</span>
            </div>

            {/* Clear H1 Headline */}
            <h1
              id="not-found-heading"
              className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl"
            >
              Page not found
            </h1>

            {/* Concise 1-line Subtext */}
            <p className="mx-auto mt-3.5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              The link may be outdated or the page has moved. Choose a pathway
              below to get back on track.
            </p>

            {/* Primary & Secondary CTA Buttons */}
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              <Link
                href="/"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-primary-600/20 transition-all duration-200 hover:bg-primary-500 hover:shadow-md hover:shadow-primary-600/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Home</span>
              </Link>

              <a
                href={GOOGLE_PLAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
              >
                <Smartphone
                  className="h-4 w-4 text-primary-600"
                  aria-hidden="true"
                />
                <span>Download Saviora</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
              </a>
            </div>
          </section>

          {/* Guided Pathways Section (4-Card Grid) */}
          <section
            aria-labelledby="guided-pathways-heading"
            className="mt-9 sm:mt-11 lg:mt-12"
          >
            <h2
              id="guided-pathways-heading"
              className="sr-only"
            >
              Helpful pathways to continue using Saviora
            </h2>

            <nav aria-label="Guided pathways">
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
                {GUIDED_PATHWAYS.map((item) => {
                  const Icon = item.icon;
                  const cardClasses =
                    "group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary-300 hover:shadow-lg hover:shadow-slate-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2";

                  const inner = (
                    <>
                      <div>
                        <div className="mb-4 flex items-center justify-between">
                          <span
                            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${item.iconBg} ${item.iconColor} transition-transform duration-200 group-hover:scale-105`}
                          >
                            <Icon className="h-5 w-5" aria-hidden={true} />
                          </span>
                          {item.external ? (
                            <ArrowUpRight
                              className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-600"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary-600"
                              aria-hidden="true"
                            />
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-slate-900 transition-colors group-hover:text-primary-600">
                          {item.title}
                        </h3>

                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                          {item.description}
                        </p>
                      </div>
                    </>
                  );

                  return (
                    <li key={item.title} className="h-full">
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={item.ariaLabel}
                          className={cardClasses}
                        >
                          {inner}
                        </a>
                      ) : (
                        <Link
                          href={item.href}
                          aria-label={item.ariaLabel}
                          className={cardClasses}
                        >
                          {inner}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </nav>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
