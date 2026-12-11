import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PRIMARY_ORIGIN = "https://saviora.app";

/**
 * Application, authentication, admin CMS, and API prefixes that must remain
 * accessible on dashboard.saviora.app without redirecting to the marketing domain.
 */
const RESERVED_DASHBOARD_PREFIXES = [
  "/admin",
  "/login-admin",
  "/api",
  "/dashboard",
  "/income",
  "/expenses",
  "/budgets",
  "/savings",
  "/reports",
  "/settings",
  "/login",
  "/register",
  "/forgot-password",
];

/**
 * Legacy alias paths mapped directly to their canonical target so redirects
 * resolve in a single 301 hop.
 */
const CANONICAL_PATH_ALIASES: Record<string, string> = {
  "/terms": "/terms-and-conditions",
  "/privacy": "/privacy-policy",
  "/recurring-transactions": "/features/recurring-transactions",
  "/free-tools/salary-and-tax-tools": "/free-tools/salary-tax-calculators",
};

function isReservedDashboardPath(pathname: string): boolean {
  return RESERVED_DASHBOARD_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function getNormalizedHost(request: NextRequest): string {
  const rawHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host ||
    "";
  return rawHost.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
}

export function proxy(request: NextRequest) {
  const host = getNormalizedHost(request);
  const { pathname, search } = request.nextUrl;

  // 1. Permanent 301 redirect for www.saviora.app -> https://saviora.app
  if (host === "www.saviora.app") {
    const resolvedPath = CANONICAL_PATH_ALIASES[pathname] || pathname;
    const target = new URL(`${resolvedPath}${search}`, PRIMARY_ORIGIN);
    return NextResponse.redirect(target, 301);
  }

  // 2. Permanent 301 redirect for duplicate marketing URLs served on dashboard.saviora.app
  if (host === "dashboard.saviora.app" && !isReservedDashboardPath(pathname)) {
    const resolvedPath = CANONICAL_PATH_ALIASES[pathname] || pathname;

    // Strip non-canonical blog filter parameters so redirects land directly on /blog
    const resolvedSearch =
      resolvedPath === "/blog" &&
      (request.nextUrl.searchParams.has("category") ||
        request.nextUrl.searchParams.has("search"))
        ? ""
        : search;

    const target = new URL(`${resolvedPath}${resolvedSearch}`, PRIMARY_ORIGIN);
    return NextResponse.redirect(target, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api/|favicon\\.ico|robots\\.txt|sitemap\\.xml|site\\.webmanifest|images/|assets/|uploads/|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|woff2|css|js|map)$).*)",
  ],
};
