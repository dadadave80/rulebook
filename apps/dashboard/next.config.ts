import type { NextConfig } from "next";
import path from "node:path";
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: false,
  outputFileTracingRoot: path.resolve(__dirname, "../.."),
  outputFileTracingIncludes: {
    "/*": [
      "../../docs/pitch/recorded-feed.json",
      "../../deployments/testnet-feed.json",
      "../../deployments/testnet.json",
      "../../rules/archive/*.json",
    ],
  },
};
export default nextConfig;
