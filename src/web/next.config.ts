import type { NextConfig } from "next";

// API calls go through src/app/api/proxy, which adds the user's session token, so there are no rewrites.
const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
