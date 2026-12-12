import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@papacambridge/theme", "@papacambridge/ui"],
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  // The admin prototype (Phase 1C.1) is left out of production builds unless built with
  // PC_ADMIN_PROTOTYPE=1 for local QA. Inlined at build time ("1" or "0"): see src/lib/admin-paths.ts.
  env: {
    PC_ADMIN_PROTOTYPE: process.env.PC_ADMIN_PROTOTYPE === "1" ? "1" : "0",
  },
};

export default nextConfig;
