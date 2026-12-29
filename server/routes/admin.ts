import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db, logAudit } from '../db.js';
import { type AuthenticatedRequest, requireAdmin, sanitizeText } from '../security.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Admin Dashboard Overview & Analytics
adminRouter.get('/overview', (_req, res) => {
  const revenueRow = db
    .prepare(
      `SELECT COALESCE(SUM(total), 0) AS totalRevenue, COUNT(*) AS totalOrders
       FROM orders WHERE status != 'cancelled'`,
    )
    .get() as { totalRevenue: number; totalOrders: number };

  const pendingOrders = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM orders WHERE status = 'pending'`).get() as {
      cnt: number;
    }
  ).cnt;

  const productStats = db
    .prepare(
      `SELECT COUNT(*) AS totalProducts,
              SUM(CASE WHEN stock <= 5 THEN 1 ELSE 0 END) AS lowStockCount
       FROM products`,
    )
    .get() as { totalProducts: number; lowStockCount: number };

  const customerCount = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'`).get() as {
      cnt: number;
    }
  ).cnt;

  const unreadMessages = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM contact_messages WHERE status = 'unread'`).get() as {
      cnt: number;
    }
  ).cnt;

  const recentOrders = db
    .prepare(
      `SELECT id, order_number AS orderNumber, customer_name AS customerName,
              total, status, created_at AS createdAt
       FROM orders ORDER BY created_at DESC LIMIT 8`,
    )
    .all();

  const categoryBreakdown = db
    .prepare(
      `SELECT c.name, COUNT(p.id) AS count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY count DESC`,
    )
    .all();

  res.json({
    kpis: {
      totalRevenue: Number(revenueRow.totalRevenue || 0),
      totalOrders: revenueRow.totalOrders,
      pendingOrders,
      totalProducts: productStats.totalProducts,
      lowStockCount: productStats.lowStockCount || 0,
      customerCount,
      unreadMessages,
    },
    recentOrders,
    categoryBreakdown,
  });
});

// Admin Products List & CRUD
adminRouter.get('/products', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    products: rows.map((r) => ({
      id: r.id,
      title: r.title,
      slug: r.slug,
      sku: r.sku,
      categoryId: r.category_id,
      categoryName: r.category_name || '',
      brand: r.brand,
      shortDescription: r.short_description,
      description: r.description,
      price: Number(r.price),
      compareAtPrice: r.compare_at_price !== null ? Number(r.compare_at_price) : null,
      stock: Number(r.stock),
      badge: r.badge,
      isFeatured: Boolean(r.is_featured),
      isActive: Boolean(r.is_active),
      images: JSON.parse(String(r.images_json || '[]')),
      variants: JSON.parse(String(r.variants_json || '[]')),
      specs: JSON.parse(String(r.specs_json || '[]')),
      tags: JSON.parse(String(r.tags_json || '[]')),
      createdAt: r.created_at,
    })),
  });
});

const productPayloadSchema = z.object({
  title: z.string().min(2).max(160),
  sku: z.string().min(2).max(60),
  categoryId: z.string().min(1),
  brand: z.string().max(80).optional().default(''),
  shortDescription: z.string().max(300).optional().default(''),
  description: z.string().max(4000).optional().default(''),
  price: z.number().min(0),
  compareAtPrice: z.number().min(0).nullable().optional().default(null),
  stock: z.number().int().min(0),
  badge: z.string().max(30).optional().default(''),
  isFeatured: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  images: z.array(z.string().max(500)).optional().default([]),
  variants: z.array(z.string().max(80)).optional().default([]),
  specs: z
    .array(z.object({ label: z.string().max(60), value: z.string().max(160) }))
    .optional()
    .default([]),
  tags: z.array(z.string().max(40)).optional().default([]),
});

adminRouter.post('/products', (req: AuthenticatedRequest, res) => {
  const parsed = productPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data.' });
    return;
  }

  const d = parsed.data;
  const id = `prod-${crypto.randomBytes(5).toString('hex')}`;
  const slug = `${slugify(d.title)}-${crypto.randomBytes(2).toString('hex')}`;
  const now = new Date().toISOString();

  try {
    db.prepare(
      `INSERT INTO products (
        id, title, slug, sku, category_id, brand, short_description, description,
        price, compare_at_price, stock, badge, is_featured, is_active,
        images_json, variants_json, specs_json, tags_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      sanitizeText(d.title),
      slug,
      sanitizeText(d.sku),
      d.categoryId,
      sanitizeText(d.brand),
      sanitizeText(d.shortDescription),
      sanitizeText(d.description),
      d.price,
      d.compareAtPrice,
      d.stock,
      sanitizeText(d.badge),
      d.isFeatured ? 1 : 0,
      d.isActive ? 1 : 0,
      JSON.stringify(d.images),
      JSON.stringify(d.variants.map(sanitizeText)),
      JSON.stringify(d.specs),
      JSON.stringify(d.tags.map(sanitizeText)),
      now,
      now,
    );

    logAudit(req.user!.sub, 'PRODUCT_CREATE', 'product', id, req.ip || '');
    res.status(201).json({ id, slug });
  } catch {
    res.status(400).json({ error: 'Could not create product. Check that SKU is unique and category exists.' });
  }
});

adminRouter.put('/products/:id', (req: AuthenticatedRequest, res) => {
  const parsed = productPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();

  try {
    const result = db
      .prepare(
        `UPDATE products SET
          title = ?, sku = ?, category_id = ?, brand = ?, short_description = ?,
          description = ?, price = ?, compare_at_price = ?, stock = ?, badge = ?,
          is_featured = ?, is_active = ?, images_json = ?, variants_json = ?,
          specs_json = ?, tags_json = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        sanitizeText(d.title),
        sanitizeText(d.sku),
        d.categoryId,
        sanitizeText(d.brand),
        sanitizeText(d.shortDescription),
        sanitizeText(d.description),
        d.price,
        d.compareAtPrice,
        d.stock,
        sanitizeText(d.badge),
        d.isFeatured ? 1 : 0,
        d.isActive ? 1 : 0,
        JSON.stringify(d.images),
        JSON.stringify(d.variants.map(sanitizeText)),
        JSON.stringify(d.specs),
        JSON.stringify(d.tags.map(sanitizeText)),
        now,
        String(req.params.id),
      );

    if (result.changes === 0) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    logAudit(req.user!.sub, 'PRODUCT_UPDATE', 'product', String(req.params.id), req.ip || '');
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Failed to update product. Ensure SKU is unique.' });
  }
});

adminRouter.delete('/products/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const result = db.prepare(`DELETE FROM products WHERE id = ?`).run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  logAudit(req.user!.sub, 'PRODUCT_DELETE', 'product', id, req.ip || '');
  res.json({ ok: true });
});

// Admin Categories CRUD
adminRouter.get('/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.image_url AS imageUrl,
              c.sort_order AS sortOrder, c.is_active AS isActive,
              (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS productCount
       FROM categories c ORDER BY c.sort_order ASC, c.name ASC`,
    )
    .all();
  res.json({ categories: rows });
});

adminRouter.post('/categories', (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2).max(80),
    description: z.string().max(300).optional().default(''),
    imageUrl: z.string().max(500).optional().default(''),
    sortOrder: z.number().int().optional().default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid category payload.' });
    return;
  }
  const id = `cat-${crypto.randomBytes(4).toString('hex')}`;
  const slug = slugify(parsed.data.name);
  try {
    db.prepare(
      `INSERT INTO categories (id, name, slug, description, image_url, sort_order, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
    ).run(
      id,
      sanitizeText(parsed.data.name),
      slug,
      sanitizeText(parsed.data.description),
      parsed.data.imageUrl,
      parsed.data.sortOrder,
      new Date().toISOString(),
    );
    logAudit(req.user!.sub, 'CATEGORY_CREATE', 'category', id, req.ip || '');
    res.status(201).json({ id, slug });
  } catch {
    res.status(400).json({ error: 'Category with this name/slug already exists.' });
  }
});

adminRouter.delete('/categories/:id', (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    const result = db.prepare(`DELETE FROM categories WHERE id = ?`).run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    logAudit(req.user!.sub, 'CATEGORY_DELETE', 'category', id, req.ip || '');
    res.json({ ok: true });
  } catch {
    res.status(409).json({ error: 'Cannot delete category that still has products assigned.' });
  }
});

// Admin Orders Management
adminRouter.get('/orders', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, order_number AS orderNumber, customer_name AS customerName,
              customer_email AS customerEmail, customer_phone AS customerPhone,
              shipping_address_json AS shippingAddressJson, items_json AS itemsJson,
              subtotal, shipping_fee AS shippingFee, total, payment_method AS paymentMethod,
              payment_status AS paymentStatus, status, notes, created_at AS createdAt
       FROM orders ORDER BY created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    orders: rows.map((r) => ({
      ...r,
      shippingAddress: JSON.parse(String(r.shippingAddressJson || '{}')),
      items: JSON.parse(String(r.itemsJson || '[]')),
    })),
  });
});

adminRouter.patch('/orders/:id/status', (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  const id = String(req.params.id);
  const result = db
    .prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ?`)
    .run(parsed.data.status, new Date().toISOString(), id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  logAudit(req.user!.sub, 'ORDER_STATUS_UPDATE', 'order', id, req.ip || '');
  res.json({ ok: true });
});

// Admin Customers, Messages, Settings & Security Audit Log
adminRouter.get('/customers', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.created_at AS createdAt,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orderCount,
              (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.user_id = u.id AND o.status != 'cancelled') AS totalSpent
       FROM users u WHERE u.role = 'customer' ORDER BY u.created_at DESC`,
    )
    .all();
  res.json({ customers: rows });
});

adminRouter.get('/messages', (_req, res) => {
  const messages = db
    .prepare(
      `SELECT id, name, email, subject, message, status, created_at AS createdAt
       FROM contact_messages ORDER BY created_at DESC`,
    )
    .all();
  const subscribers = db
    .prepare(`SELECT id, email, created_at AS createdAt FROM newsletter_subscribers ORDER BY created_at DESC`)
    .all();
  res.json({ messages, subscribers });
});

adminRouter.patch('/messages/:id', (req, res) => {
  const schema = z.object({ status: z.enum(['unread', 'read', 'replied']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  db.prepare(`UPDATE contact_messages SET status = ? WHERE id = ?`).run(
    parsed.data.status,
    String(req.params.id),
  );
  res.json({ ok: true });
});

adminRouter.put('/settings', (req: AuthenticatedRequest, res) => {
  const schema = z.record(z.string().max(500));
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings payload.' });
    return;
  }
  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO store_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  );
  for (const [k, v] of Object.entries(parsed.data)) {
    upsert.run(sanitizeText(k), sanitizeText(v), now);
  }
  logAudit(req.user!.sub, 'SETTINGS_UPDATE', 'settings', 'store', req.ip || '');
  res.json({ ok: true });
});

adminRouter.get('/audit-logs', (_req, res) => {
  const logs = db
    .prepare(
      `SELECT id, user_id AS userId, action, target_type AS targetType,
              target_id AS targetId, ip_address AS ipAddress, created_at AS createdAt
       FROM audit_logs ORDER BY created_at DESC LIMIT 50`,
    )
    .all();
  res.json({ logs });
});
