import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: [
    "**.run.app",
    "**.google.com",
    "**.usercontent.goog",
    "127.0.0.1",
  ],
};

export default nextConfig;
