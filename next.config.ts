import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@storyboard/analyzer"],
  serverExternalPackages: ["ts-morph", "@ts-morph/common"],
};

export default nextConfig;
