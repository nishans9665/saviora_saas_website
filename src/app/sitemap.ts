import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

const TOOLS = [
  "salary-calculator",
  "income-tax-calculator",
  "take-home-salary-calculator",
  "epf-calculator",
  "etf-calculator",
  "vat-calculator",
  "gratuity-calculator",
  "overtime-calculator",
];

const SALARY_TAX_CATEGORY = ["salary-tax-calculators"];

const LOAN_TOOLS = [
  "loan-financial-tools",
  "loan-emi-calculator",
  "personal-loan-calculator",
  "home-loan-calculator",
  "vehicle-loan-calculator",
  "simple-interest-calculator",
  "compound-interest-calculator",
  "fixed-deposit-calculator",
  "credit-card-interest-calculator",
  "debt-repayment-calculator",
];

const INVESTMENT_TOOLS = [
  "investment-savings-tools",
  "investment-return-calculator",
  "sip-calculator",
  "savings-goal-calculator",
  "retirement-calculator",
  "investment-profit-loss-calculator",
  "inflation-calculator",
  "monthly-savings-calculator",
  "roi-calculator",
  "investment-growth-calculator",
  "emergency-fund-calculator",
];

const COUNTRIES = [
  "usa",
  "uk",
  "australia",
  "canada",
  "india",
  "sri-lanka",
  "singapore",
  "uae",
];

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://saviora.app";
  const currentDate = new Date();

  const toolRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/free-tools`,
      lastModified: currentDate,
      changeFrequency: "daily",
      priority: 0.95,
    },
    ...SALARY_TAX_CATEGORY.map((hub) => ({
      url: `${baseUrl}/free-tools/${hub}`,
      lastModified: currentDate,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...TOOLS.map((tool) => ({
      url: `${baseUrl}/free-tools/${tool}`,
      lastModified: currentDate,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...LOAN_TOOLS.map((tool) => ({
      url: `${baseUrl}/free-tools/${tool}`,
      lastModified: currentDate,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...INVESTMENT_TOOLS.map((tool) => ({
      url: `${baseUrl}/free-tools/${tool}`,
      lastModified: currentDate,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),

    ...TOOLS.flatMap((tool) =>
      COUNTRIES.map((country) => ({
        url: `${baseUrl}/free-tools/${tool}/${country}`,
        lastModified: currentDate,
        changeFrequency: "weekly" as const,
        priority: 0.85,
      }))
    ),
  ];

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: currentDate,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/features`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features/recurring-transactions`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/income-tracker`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/expense-tracker`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/monthly-budget-planning`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/savings-goals`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/financial-analytics`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/multi-currency-management`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/pricing`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/careers`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/changelog`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/terms-and-conditions`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/refund-policy`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const helpBaseRoute: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/help`,
      lastModified: currentDate,
      changeFrequency: "weekly",
      priority: 0.85,
    },
  ];

  let dynamicHelpRoutes: MetadataRoute.Sitemap = [];
  let dynamicBlogRoutes: MetadataRoute.Sitemap = [];

  try {
    const [helpCategories, helpArticles, blogPosts] = await Promise.all([
      prisma.helpCategory.findMany({
        where: { isActive: true },
        select: { slug: true, updatedAt: true },
      }),
      prisma.helpArticle.findMany({
        where: { status: "PUBLISHED", category: { isActive: true } },
        select: { slug: true, updatedAt: true },
      }),
      prisma.blogPost.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true },
      }),
    ]);

    dynamicHelpRoutes = [
      ...helpCategories.map((cat) => ({
        url: `${baseUrl}/help/category/${cat.slug}`,
        lastModified: cat.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.75,
      })),
      ...helpArticles.map((art) => ({
        url: `${baseUrl}/help/${art.slug}`,
        lastModified: art.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ];

    dynamicBlogRoutes = blogPosts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    }));
  } catch {
    // Gracefully fall back to static sitemap entries when DB is unavailable during static build
  }

  return [
    ...toolRoutes,
    ...staticRoutes,
    ...helpBaseRoute,
    ...dynamicHelpRoutes,
    ...dynamicBlogRoutes,
  ];
}
