import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: [
      "@phosphor-icons/react",
      "recharts",
      "motion/react",
    ],
  },
};

export default nextConfig;
