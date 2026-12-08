import type { NextConfig } from "next";

// same-origin-allow-popups lets Firebase poll popup.closed across the
// cross-origin Google/Firebase auth helper. Avoid stricter COOP values.
const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Only takes effect once www.nevadaappearances.com is connected to
      // the App Hosting backend; until then the hosting edge answers 404
      // before the request reaches Next.js.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.nevadaappearances.com" }],
        destination: "https://nevadaappearances.com/:path*",
        permanent: true,
      },
      {
        source: "/pricing",
        destination: "/appearance-attorney-pricing",
        permanent: true,
      },
      {
        source: "/court-appearance-fees",
        destination: "/appearance-attorney-pricing",
        permanent: true,
      },
      {
        source: "/appearance-attorney-coverage",
        destination: "/court-appearance-coverage",
        permanent: true,
      },
      {
        source: "/hire",
        destination: "/signup?role=firm",
        permanent: true,
      },
      {
        source: "/directory",
        destination: "/courtroom-directory",
        permanent: true,
      },
      {
        source: "/directory/:path*",
        destination: "/courtroom-directory/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          {
            key: "Strict-Transport-Security",
            // No includeSubDomains until every nevadaappearances.com subdomain
            // (mail/autodiscover CNAMEs etc.) is confirmed to serve HTTPS.
            value: "max-age=63072000",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
