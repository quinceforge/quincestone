import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return {
      // Deprecated PKCE recovery URLs are only navigation compatibility.
      // Route them internally to the credential-discarding reissue handler,
      // before the generic callback can exchange a signup/auth code.
      beforeFiles: [
        { source: "/callback", has: [{ type: "query", key: "purpose", value: "recovery" }], destination: "/reset-password" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
