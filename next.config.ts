import type { NextConfig } from 'next';

// Server rendering is enabled (no `output: 'export'`) so the app can use
// route handlers, Supabase SSR authentication and server-only API keys.
const nextConfig: NextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
