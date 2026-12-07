import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@papacambridge/theme", "@papacambridge/ui"],
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
};

export default nextConfig;
