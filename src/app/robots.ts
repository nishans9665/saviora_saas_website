import type { MetadataRoute } from "next";

const PRIMARY_SITE_URL = "https://saviora.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/login-admin",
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
      ],
    },
    sitemap: `${PRIMARY_SITE_URL}/sitemap.xml`,
  };
}
