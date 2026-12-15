import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Default is 1 MB; player photos allow up to 3 MB in updatePlayerPhoto
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
};

export default nextConfig;