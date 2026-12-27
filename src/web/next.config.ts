import type { NextConfig } from "next";

// API calls go through src/app/api/proxy, which adds the user's session token, so there are no rewrites.
const nextConfig: NextConfig = {
  output: "standalone",
  // The rules for coding assistants are in AGENTS.md in the root folder; without these two, `npm run dev` adds one here.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Keep trailing slashes on /api/proxy paths: the service's collection routes end with one.
  skipTrailingSlashRedirect: true,
  // Pages an agent writes run in a sandboxed frame; this stops that frame from going to other sites.
  headers: async () => [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-src 'self'" }] }],
  // Addresses from before the menu was renamed.
  redirects: async () => [
    { source: "/studio", destination: "/studio/agents", permanent: false },
    { source: "/studio/orchestrators/:id/designer", destination: "/studio/teams/:id", permanent: false },
    { source: "/studio/orchestrators/:path*", destination: "/studio/teams/:path*", permanent: false },
    { source: "/studio/mcp-servers", destination: "/studio/tools", permanent: false },
    { source: "/studio/llm-connections", destination: "/studio/models", permanent: false },
  ],
};

export default nextConfig;
