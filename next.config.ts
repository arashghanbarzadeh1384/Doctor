import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  typedRoutes: true,
  outputFileTracingIncludes: {
    "/api/v1/medications/search": ["./data/drug-catalog-index/**/*.json.gz"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" }
    ]
  }
};

export default config;
