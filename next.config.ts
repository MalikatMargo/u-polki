import { networkInterfaces } from 'node:os';
import type { NextConfig } from 'next';

const config: NextConfig = {
  agentRules: false,
  allowedDevOrigins: Object.values(networkInterfaces()).flatMap((addresses) => (
    addresses?.filter((entry) => entry.family === 'IPv4').map((entry) => entry.address) ?? []
  )),
  devIndicators: false,
  poweredByHeader: false,
};

export default config;
