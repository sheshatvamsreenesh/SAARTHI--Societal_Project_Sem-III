import type { NextConfig } from 'next';
import { resolveDataSource } from './src/lib/config/data-source';

const hostedBuild = Boolean(process.env.VERCEL) || process.cwd().startsWith('/vercel/');
const dataSource = resolveDataSource(process.env.VERCEL_GIT_COMMIT_REF, hostedBuild);

// Server rendering is enabled (no `output: 'export'`) so the app can use
// route handlers, Supabase SSR authentication and server-only API keys.
const nextConfig: NextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  // Inlined at build time, so runtime variables cannot change the choice.
  env: { SAARTHI_DATA_SOURCE: dataSource },
  // Lets anyone confirm which data a deployment uses without signing in.
  async headers() {
    return dataSource === 'demo'
      ? [{ source: '/:path*', headers: [{ key: 'X-Saarthi-Data-Source', value: 'demo' }, { key: 'X-Saarthi-Commit', value: (process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7) }] }]
      : [];
  },
};

export default nextConfig;
