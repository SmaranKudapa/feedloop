import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // a page you were on less than 30 s ago opens from memory; the live refresh then brings it up to date
  experimental: { staleTimes: { dynamic: 30 } },
};

export default nextConfig;
