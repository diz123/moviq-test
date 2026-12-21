import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // The cancel link is the only key to a spot: never send it on in a Referer header.
  async headers() {
    return [{ source: '/s/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] }];
  },
};

export default config;
