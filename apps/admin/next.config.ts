import type { NextConfig } from "next";
import { withQuincestoneBrand } from "@quincestone/config/build";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: "100mb",
    },
  },
};

// Brand edition is chosen at build time: QS_BRAND unset keeps QVS 3 production output; QS_BRAND=qvs4 builds the candidate.
export default withQuincestoneBrand(nextConfig);
