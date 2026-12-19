import type { NextConfig } from "next";

// Owner request, 12 Dec 2026: the Vercel deployment (papacambridge-1.vercel.app) is a test site, so
// its builds show the test data. Vercel sets VERCEL=1 when it builds. Setting PC_FIXTURES=0 in the
// Vercel project turns the test data off again. Local dev, local builds and tests are unchanged.
// Remove this line before any real launch.
if (process.env.VERCEL === "1" && !process.env.PC_FIXTURES) process.env.PC_FIXTURES = "1";

const nextConfig: NextConfig = {
  transpilePackages: ["@papacambridge/theme", "@papacambridge/ui"],
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  // Trace supplied Yearly Solved Past Papers JSON + visual assets (never PDFs or markdown) into
  // serverless routes that read `subjects/` at runtime, so Vercel deployments serve them cleanly.
  outputFileTracingIncludes: {
    "/products": ["../../subjects/**/JSON/**/*"],
    "/products/*": ["../../subjects/**/JSON/**/*"],
    "/boards/**/*": ["../../subjects/**/JSON/**/*", "./public/yearly-solved-questions/**/manifest.json"],
    "/checkout/confirmation": ["../../subjects/**/JSON/**/*"],
    "/yearly-solved-papers/**/*": ["../../subjects/**/JSON/**/*"],
    "/revision-notes-assets/**/*": ["../../subjects/**/JSON/**/*"],
  },
  outputFileTracingExcludes: {
    "/*": [
      "../../subjects/**/*.pdf",
      "../../subjects/**/*.md",
      "./public/yearly-solved-questions/**/*.jpg",
    ],
  },
  // There are no free topical papers pages (owner, 18 Dec 2026: Topical Past Papers are sold only as the
  // product). Their old addresses open the Topical Past Papers products: a board's or a level's list, or
  // the subject's product (src/lib/topical-papers.ts). Temporary (307), so the decision stays reversible.
  async redirects() {
    return [
      { source: "/boards/:board/topical-papers", destination: "/products?type=topical-papers&board=:board", permanent: false },
      {
        source: "/boards/:board/:qualification/topical-papers",
        destination: "/products?type=topical-papers&board=:board&qualification=:qualification",
        permanent: false,
      },
      {
        source: "/boards/:board/:qualification/:subject/topical-papers/:topic*",
        destination: "/products/:board-:qualification-:subject-topical-papers",
        permanent: false,
      },
    ];
  },
  // The admin prototype (Phase 1C.1) is left out of production builds unless built with
  // PC_ADMIN_PROTOTYPE=1 for local QA. Inlined at build time ("1" or "0"): see src/lib/admin-paths.ts.
  // The Parent / Guardian prototype (Phase 1D.2) the same way with PC_PARENT_PROTOTYPE=1: see
  // src/lib/parent-paths.ts.
  // Synthetic fixtures (the sample student, reviewer state menus, cart scenarios, sample assistant
  // replies) load only in a fixture environment: `PC_FIXTURES=1 pnpm dev`, or tests. The ordinary
  // dev server and every default local build leave them out; Vercel builds include them (above).
  // Inlined the same way: see src/lib/prototype-qa.ts.
  env: {
    PC_ADMIN_PROTOTYPE: process.env.PC_ADMIN_PROTOTYPE === "1" ? "1" : "0",
    PC_PARENT_PROTOTYPE: process.env.PC_PARENT_PROTOTYPE === "1" ? "1" : "0",
    PC_FIXTURES: process.env.PC_FIXTURES === "1" ? "1" : "0",
  },
};

export default nextConfig;
