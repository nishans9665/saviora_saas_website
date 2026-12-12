import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  reactStrictMode: true,
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
  experimental: {
    optimizePackageImports: [
      "framer-motion",
      "@radix-ui/react-slot",
      "clsx",
      "tailwind-merge",
      "lucide-react",
      "recharts",
    ],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "www.saviora.app",
          },
        ],
        destination: "https://saviora.app/:path*",
        statusCode: 301,
      },
      {
        source: "/terms",
        destination: "/terms-and-conditions",
        statusCode: 301,
      },
      {
        source: "/privacy",
        destination: "/privacy-policy",
        statusCode: 301,
      },
      {
        source: "/recurring-transactions",
        destination: "/features/recurring-transactions",
        statusCode: 301,
      },
      {
        source: "/free-tools/salary-and-tax-tools",
        destination: "/free-tools/salary-tax-calculators",
        statusCode: 301,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:all*(svg|jpg|png|webp|avif|woff2)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/login-admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive",
          },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive",
          },
        ],
      },
      {
        source: "/api/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
