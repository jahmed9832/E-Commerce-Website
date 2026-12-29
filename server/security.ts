import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
}

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

const COOKIE_NAME = 'tsc_session';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL_SECONDS,
    issuer: 'three-star-corner',
    audience: 'tsc-web',
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'three-star-corner',
      audience: 'tsc-web',
    });
    if (typeof decoded === 'string') return null;
    return decoded as AuthTokenPayload;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'strict',
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'strict',
    path: '/',
  });
}

export function authenticateOptional(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const token = req.cookies?.[COOKIE_NAME];
  if (typeof token === 'string' && token.length > 0) {
    const payload = verifyAuthToken(token);
    if (payload) {
      req.user = payload;
    }
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Insufficient permissions.' });
    return;
  }
  next();
}

/**
 * Blocks automated AI scrapers / headless bots from hitting internal BFF endpoints
 * and enforces custom header on state-changing requests to mitigate CSRF.
 */
const BLOCKED_BOT_PATTERN =
  /(gptbot|chatgpt|ccbot|anthropic|claudebot|bytespider|google-extended|scrapy|httpclient|python-requests|curl\/|wget\/)/i;

export function gatewayGuard(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  const ua = req.get('user-agent') || '';
  if (!ua || BLOCKED_BOT_PATTERN.test(ua)) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  // Enforce custom X-TSC-Client header on state-changing requests (CSRF defense-in-depth)
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const clientHeader = req.get('x-tsc-client');
    if (clientHeader !== '1') {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  next();
}

export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
}
