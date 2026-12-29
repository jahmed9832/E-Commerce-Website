import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const isProd = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET || '';

if (isProd && jwtSecret.length < 32) {
  throw new Error('FATAL: JWT_SECRET must be at least 32 characters in production.');
}

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: jwtSecret || 'dev_only_fallback_secret_change_me_immediately_64chars_min',
  gatewayPrefix: process.env.GATEWAY_PREFIX || '/_gateway',
  adminSeed: {
    email: process.env.ADMIN_EMAIL || 'admin@threestarcorner.com',
    password: process.env.ADMIN_PASSWORD || 'ThreeStar#Admin2026!',
    name: process.env.ADMIN_NAME || 'Three Star Admin',
  },
  dbPath: path.resolve(process.cwd(), 'server', 'data', 'store.db'),
};
