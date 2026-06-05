import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the LAN host when accessing the dev server from other devices
  allowedDevOrigins: ['192.168.4.51'],
  /* config options here */
};

export default nextConfig;
