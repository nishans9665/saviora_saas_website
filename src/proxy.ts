import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { findActiveRedirect } from "@/lib/redirects/cache";
import { buildFinalRedirectLocation } from "@/lib/redirects/validation";

const PRIMARY_ORIGIN = "https://saviora.app";

/**
 * Application, authentication, admin CMS, and API prefixes that must remain
 * accessible without custom marketing redirects.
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

const SYSTEM_BYPASS_PREFIXES = ["/admin", "/login-admin", "/api", "/_next"];

/**
 * Built-in legacy alias paths mapped directly to their canonical target so
 * redirects resolve in a single 301 hop.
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

function isSystemBypassPath(pathname: string): boolean {
  return SYSTEM_BYPASS_PREFIXES.some(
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

export async function proxy(request: NextRequest) {
  const host = getNormalizedHost(request);
  const { pathname, search, origin } = request.nextUrl;

  // Never intercept admin CMS, login-admin, API routes, or internal Next.js routes
  if (isSystemBypassPath(pathname)) {
    return NextResponse.next();
  }

  // 1. Check CMS-managed URL Redirect rules (O(1) cached lookup, real HTTP 301 / 302 / 410)
  const activeRule = await findActiveRedirect(host, pathname, search);
  if (activeRule) {
    if (activeRule.redirectType === 410) {
      return new NextResponse(
        "410 Gone — This resource has been permanently removed.",
        {
          status: 410,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "X-Robots-Tag": "noindex, nofollow",
            "Cache-Control": "public, max-age=300",
          },
        }
      );
    }

    const statusCode = activeRule.redirectType === 302 ? 302 : 301;
    const targetLocation = buildFinalRedirectLocation(
      activeRule,
      origin,
      search
    );
    return NextResponse.redirect(targetLocation, statusCode);
  }

  // 2. Permanent 301 redirect for www.saviora.app -> https://saviora.app
  if (host === "www.saviora.app") {
    const resolvedPath = CANONICAL_PATH_ALIASES[pathname] || pathname;
    const target = new URL(`${resolvedPath}${search}`, PRIMARY_ORIGIN);
    return NextResponse.redirect(target, 301);
  }

  // 3. Permanent 301 redirect for duplicate marketing URLs served on dashboard.saviora.app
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
