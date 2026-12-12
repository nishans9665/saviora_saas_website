import type { Metadata } from "next";
import { Navbar } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";
import { Hero } from "@/components/sections/Hero";
import { Features } from "@/components/sections/Features";
import { SmartFeatures } from "@/components/sections/SmartFeatures";
import { Showcases } from "@/components/sections/Showcases";
import { LatestBlogPosts } from "@/components/sections/LatestBlogPosts";
import { FAQ } from "@/components/sections/FAQ";
import { faqs } from "@/lib/faqs";
import { LAUNCH_OFFER } from "@/lib/offer-config";
import { FinalCTA } from "@/components/sections/FinalCTA";

const siteUrl = "https://saviora.app";
const pageTitle = "Free Expense Tracker & Monthly Budget Planner App | Saviora";
const pageDescription =
  "Use Saviora as your personal finance app, income and expense tracker, and monthly budget planner. Monitor savings goals and try Pro free for 90 days.";
const ogImageUrl = `${siteUrl}/images/og-image.png`;

export const revalidate = 60;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    absolute: pageTitle,
  },
  description: pageDescription,
  alternates: {
    canonical: `${siteUrl}/`,
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${siteUrl}/`,
    siteName: "Saviora",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: ogImageUrl,
        width: 1200,
        height: 630,
        alt: "Saviora personal finance app for expense tracking, monthly budgeting, and savings goals",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    site: "@SavioraOfficial",
    creator: "@SavioraOfficial",
    images: [
      {
        url: ogImageUrl,
        alt: "Saviora personal finance app for expense tracking, monthly budgeting, and savings goals",
      },
    ],
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "Saviora",
      url: `${siteUrl}/`,
      logo: {
        "@type": "ImageObject",
        "@id": `${siteUrl}/#logo`,
        url: `${siteUrl}/android-chrome-512x512.png`,
        contentUrl: `${siteUrl}/android-chrome-512x512.png`,
        width: 512,
        height: 512,
        caption: "Saviora",
      },
      description:
        "Saviora provides an all-in-one personal finance app for income and expense tracking, monthly budget planning, and savings goal management.",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@saviora.com",
        url: `${siteUrl}/contact`,
        availableLanguage: ["English"],
      },
      sameAs: [
        "https://x.com/SavioraOfficial",
        "https://www.linkedin.com/company/savioraofficial/",
        "https://www.facebook.com/savioraglobal/",
        "https://www.instagram.com/savioraglobal/",
        "https://www.tiktok.com/@savioraofficial",
        "https://www.pinterest.com/savioraapp/",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "Saviora",
      url: `${siteUrl}/`,
      description:
        "Personal finance app for income and expense tracking, monthly budget planning, and savings goal tracking.",
      inLanguage: "en-US",
      publisher: {
        "@id": `${siteUrl}/#organization`,
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${siteUrl}/#software`,
      name: "Saviora",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, Android",
      url: `${siteUrl}/`,
      image: ogImageUrl,
      description:
        "Saviora is a personal finance and budget planner app for tracking daily income and expenses, managing monthly category budgets, monitoring savings goals, scheduling recurring transactions, and exporting PDF and CSV reports.",
      publisher: {
        "@id": `${siteUrl}/#organization`,
      },
      offers: [
        {
          "@type": "Offer",
          name: "90-Day Pro Free Trial",
          price: "0",
          priceCurrency: "USD",
          url: `${siteUrl}/pricing`,
          description:
            "90-day free trial with full Saviora Pro access, no credit card required.",
        },
        {
          "@type": "Offer",
          name: "Saviora Pro Monthly",
          price: LAUNCH_OFFER.monthlyPrice.replace("$", ""),
          priceCurrency: "USD",
          url: `${siteUrl}/pricing`,
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: LAUNCH_OFFER.monthlyPrice.replace("$", ""),
            priceCurrency: "USD",
            unitCode: "MON",
          },
          description:
            "Saviora Pro Monthly subscription billed monthly, cancel anytime.",
        },
        {
          "@type": "Offer",
          name: "Saviora Pro Yearly",
          price: LAUNCH_OFFER.yearlyPrice.replace("$", ""),
          priceCurrency: "USD",
          url: `${siteUrl}/pricing`,
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: LAUNCH_OFFER.yearlyPrice.replace("$", ""),
            priceCurrency: "USD",
            unitCode: "ANN",
          },
          description:
            "Saviora Pro Yearly subscription billed annually, save 16%.",
        },
      ],
      featureList: [
        "Income Tracking",
        "Expense Tracking",
        "Monthly Budget Planning",
        "Savings Goal Tracker",
        "Recurring Transactions",
        "Financial Health Analytics",
        "Multi-Currency Support",
        "PDF and CSV Report Exports",
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${siteUrl}/#faq`,
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    },
  ],
};

export default function Home() {
  return (
    <>
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\u003c"),
        }}
      />
      <Navbar />
      <main className="flex flex-col min-h-screen">
        <Hero />
        <Features />
        <SmartFeatures />
        <Showcases />
        <LatestBlogPosts />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </>
  );
}
