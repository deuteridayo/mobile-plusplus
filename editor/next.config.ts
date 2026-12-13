import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  ...(process.env.MOBILE_DEPLOY_TARGET === 'pages' ? { output: 'export' as const } : {}),
};

export default nextConfig;
