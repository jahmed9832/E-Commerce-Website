import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db, logAudit } from '../db.js';
import {
  type AuthenticatedRequest,
  clearAuthCookie,
  hashPassword,
  requireAuth,
  sanitizeText,
  setAuthCookie,
  signAuthToken,
  verifyPassword,
} from '../security.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128),
  phone: z.string().max(30).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(128),
});

authRouter.post('/register', authLimiter, (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const name = sanitizeText(parsed.data.name);
  const phone = sanitizeText(parsed.data.phone);

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(parsed.data.password);

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, phone, created_at)
     VALUES (?, ?, ?, ?, 'customer', ?, ?)`,
  ).run(userId, name, email, passwordHash, phone, now);

  const token = signAuthToken({ sub: userId, email, name, role: 'customer' });
  setAuthCookie(res, token);
  logAudit(userId, 'USER_REGISTER', 'user', userId, req.ip || '');

  res.status(201).json({
    user: { id: userId, name, email, role: 'customer', phone },
  });
});

authRouter.post('/login', authLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const user = db
    .prepare(
      `SELECT id, name, email, password_hash, role, phone, address FROM users WHERE email = ?`,
    )
    .get(email) as
    | {
        id: string;
        name: string;
        email: string;
        password_hash: string;
        role: 'customer' | 'admin';
        phone: string;
        address: string;
      }
    | undefined;

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    logAudit(null, 'LOGIN_FAILED', 'user', email, req.ip || '');
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  setAuthCookie(res, token);
  logAudit(user.id, 'USER_LOGIN', 'user', user.id, req.ip || '');

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
    },
  });
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.json({ user: null });
    return;
  }
  const user = db
    .prepare(`SELECT id, name, email, role, phone, address, created_at FROM users WHERE id = ?`)
    .get(req.user.sub);
  res.json({ user: user || null });
});

authRouter.patch('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2).max(80),
    phone: z.string().max(30).optional().default(''),
    address: z.string().max(300).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile fields.' });
    return;
  }
  db.prepare(`UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?`).run(
    sanitizeText(parsed.data.name),
    sanitizeText(parsed.data.phone),
    sanitizeText(parsed.data.address),
    req.user!.sub,
  );
  const updated = db
    .prepare(`SELECT id, name, email, role, phone, address FROM users WHERE id = ?`)
    .get(req.user!.sub);
  res.json({ user: updated });
});
