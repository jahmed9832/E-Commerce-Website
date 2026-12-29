import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db, logAudit } from '../db.js';
import { type AuthenticatedRequest, requireAuth, sanitizeText } from '../security.js';

export const publicRouter = Router();

const formLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Please wait a few minutes.' },
});

function parseProductRow(row: Record<string, unknown>) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    sku: row.sku,
    categoryId: row.category_id,
    categoryName: row.category_name || '',
    categorySlug: row.category_slug || '',
    brand: row.brand,
    shortDescription: row.short_description,
    description: row.description,
    price: Number(row.price),
    compareAtPrice: row.compare_at_price !== null ? Number(row.compare_at_price) : null,
    stock: Number(row.stock),
    ratingAvg: Number(row.rating_avg),
    reviewCount: Number(row.review_count),
    badge: row.badge,
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
    images: JSON.parse(String(row.images_json || '[]')),
    variants: JSON.parse(String(row.variants_json || '[]')),
    specs: JSON.parse(String(row.specs_json || '[]')),
    tags: JSON.parse(String(row.tags_json || '[]')),
    createdAt: row.created_at,
  };
}

// Storefront settings (non-sensitive public settings only)
publicRouter.get('/storefront', (_req, res) => {
  const rows = db.prepare(`SELECT key, value FROM store_settings`).all() as Array<{
    key: string;
    value: string;
  }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;

  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.image_url AS imageUrl,
              (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS productCount
       FROM categories c
       WHERE c.is_active = 1
       ORDER BY c.sort_order ASC, c.name ASC`,
    )
    .all();

  res.json({ settings, categories });
});

// Advanced multi-facet product filtering & sorting
publicRouter.get('/catalog', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const brand = typeof req.query.brand === 'string' ? req.query.brand.trim() : '';
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
  const minRating = req.query.minRating ? Number(req.query.minRating) : null;
  const inStockOnly = req.query.inStock === 'true';
  const featuredOnly = req.query.featured === 'true';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(48, Math.max(1, Number(req.query.limit || 24)));
  const offset = (page - 1) * limit;

  const conditions: string[] = ['p.is_active = 1'];
  const params: Array<string | number> = [];

  if (q) {
    conditions.push(
      `(p.title LIKE ? OR p.short_description LIKE ? OR p.brand LIKE ? OR p.tags_json LIKE ?)`,
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (category && category !== 'all') {
    conditions.push(`(c.slug = ? OR p.category_id = ?)`);
    params.push(category, category);
  }
  if (brand && brand !== 'all') {
    conditions.push(`p.brand = ?`);
    params.push(brand);
  }
  if (minPrice !== null && !Number.isNaN(minPrice)) {
    conditions.push(`p.price >= ?`);
    params.push(minPrice);
  }
  if (maxPrice !== null && !Number.isNaN(maxPrice)) {
    conditions.push(`p.price <= ?`);
    params.push(maxPrice);
  }
  if (minRating !== null && !Number.isNaN(minRating)) {
    conditions.push(`p.rating_avg >= ?`);
    params.push(minRating);
  }
  if (inStockOnly) {
    conditions.push(`p.stock > 0`);
  }
  if (featuredOnly) {
    conditions.push(`p.is_featured = 1`);
  }

  let orderBy = `p.is_featured DESC, p.created_at DESC`;
  switch (sort) {
    case 'price_asc':
      orderBy = `p.price ASC`;
      break;
    case 'price_desc':
      orderBy = `p.price DESC`;
      break;
    case 'rating':
      orderBy = `p.rating_avg DESC, p.review_count DESC`;
      break;
    case 'newest':
      orderBy = `p.created_at DESC`;
      break;
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const totalRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ${whereClause}`,
    )
    .get(...params) as { cnt: number };

  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as Array<Record<string, unknown>>;

  const brands = db
    .prepare(
      `SELECT DISTINCT brand FROM products WHERE is_active = 1 AND brand != '' ORDER BY brand ASC`,
    )
    .all() as Array<{ brand: string }>;

  const priceBounds = db
    .prepare(
      `SELECT COALESCE(MIN(price), 0) AS minPrice, COALESCE(MAX(price), 1000) AS maxPrice
       FROM products WHERE is_active = 1`,
    )
    .get() as { minPrice: number; maxPrice: number };

  res.json({
    products: rows.map(parseProductRow),
    total: totalRow.cnt,
    page,
    totalPages: Math.max(1, Math.ceil(totalRow.cnt / limit)),
    facets: {
      brands: brands.map((b) => b.brand),
      minPrice: Math.floor(priceBounds.minPrice),
      maxPrice: Math.ceil(priceBounds.maxPrice),
    },
  });
});

// Single product detail + reviews
publicRouter.get('/catalog/:slugOrId', (req, res) => {
  const key = String(req.params.slugOrId);
  const row = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE (p.slug = ? OR p.id = ?) AND p.is_active = 1
       LIMIT 1`,
    )
    .get(key, key) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const reviews = db
    .prepare(
      `SELECT id, author_name AS authorName, rating, title, comment, verified_purchase AS verifiedPurchase, created_at AS createdAt
       FROM reviews WHERE product_id = ? ORDER BY created_at DESC`,
    )
    .all(String(row.id));

  res.json({
    product: parseProductRow(row),
    reviews,
  });
});

// Submit a review (authenticated users only)
publicRouter.post('/catalog/:productId/reviews', requireAuth, formLimiter, (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    rating: z.number().int().min(1).max(5),
    title: z.string().min(2).max(100),
    comment: z.string().min(5).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review.' });
    return;
  }

  const productId = String(req.params.productId);
  const product = db
    .prepare(`SELECT id FROM products WHERE id = ? AND is_active = 1`)
    .get(productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const reviewId = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, comment, verified_purchase, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
  ).run(
    reviewId,
    productId,
    req.user!.sub,
    req.user!.name,
    parsed.data.rating,
    sanitizeText(parsed.data.title),
    sanitizeText(parsed.data.comment),
    now,
  );

  // Recalculate product rating
  const stats = db
    .prepare(`SELECT AVG(rating) AS avgRating, COUNT(*) AS cnt FROM reviews WHERE product_id = ?`)
    .get(productId) as { avgRating: number; cnt: number };

  db.prepare(`UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?`).run(
    Number((stats.avgRating || 0).toFixed(2)),
    stats.cnt,
    productId,
  );

  res.status(201).json({ ok: true });
});

// Place order (server-side authoritative pricing & atomic stock deduction)
publicRouter.post('/orders', formLimiter, (req: AuthenticatedRequest, res) => {
  const orderSchema = z.object({
    customerName: z.string().min(2).max(100),
    customerEmail: z.string().email().max(120),
    customerPhone: z.string().min(5).max(30),
    shippingAddress: z.object({
      line1: z.string().min(4).max(200),
      city: z.string().min(2).max(80),
      state: z.string().max(80).optional().default(''),
      postalCode: z.string().min(2).max(20),
      country: z.string().min(2).max(80),
    }),
    paymentMethod: z.enum(['card', 'cod', 'bank_transfer']).default('card'),
    notes: z.string().max(500).optional().default(''),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.number().int().min(1).max(25),
          variant: z.string().max(80).optional().default(''),
        }),
      )
      .min(1)
      .max(30),
  });

  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
    return;
  }

  const data = parsed.data;
  const settingsRows = db.prepare(`SELECT key, value FROM store_settings`).all() as Array<{
    key: string;
    value: string;
  }>;
  const settingsMap = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
  const freeThreshold = Number(settingsMap.freeShippingThreshold || 120);
  const flatShipping = Number(settingsMap.flatShippingFee || 9.99);

  try {
    db.exec('BEGIN IMMEDIATE');

    const verifiedItems: Array<{
      productId: string;
      title: string;
      sku: string;
      price: number;
      quantity: number;
      variant: string;
      image: string;
    }> = [];
    let subtotal = 0;

    for (const item of data.items) {
      const prod = db
        .prepare(
          `SELECT id, title, sku, price, stock, images_json FROM products WHERE id = ? AND is_active = 1`,
        )
        .get(item.productId) as
        | {
            id: string;
            title: string;
            sku: string;
            price: number;
            stock: number;
            images_json: string;
          }
        | undefined;

      if (!prod) {
        throw new Error('PRODUCT_UNAVAILABLE');
      }
      if (prod.stock < item.quantity) {
        throw new Error(`INSUFFICIENT_STOCK:${prod.title}`);
      }

      db.prepare(`UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?`).run(
        item.quantity,
        new Date().toISOString(),
        prod.id,
      );

      const images = JSON.parse(prod.images_json || '[]') as string[];
      subtotal += prod.price * item.quantity;
      verifiedItems.push({
        productId: prod.id,
        title: prod.title,
        sku: prod.sku,
        price: prod.price,
        quantity: item.quantity,
        variant: sanitizeText(item.variant),
        image: images[0] || '',
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const shippingFee = subtotal >= freeThreshold ? 0 : flatShipping;
    const total = Number((subtotal + shippingFee).toFixed(2));
    const orderId = crypto.randomUUID();
    const orderNumber = `TSC-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO orders (
        id, order_number, user_id, customer_name, customer_email, customer_phone,
        shipping_address_json, items_json, subtotal, shipping_fee, discount_amount, total,
        payment_method, payment_status, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'pending', ?, ?, ?)`,
    ).run(
      orderId,
      orderNumber,
      req.user?.sub || null,
      sanitizeText(data.customerName),
      data.customerEmail.toLowerCase().trim(),
      sanitizeText(data.customerPhone),
      JSON.stringify({
        line1: sanitizeText(data.shippingAddress.line1),
        city: sanitizeText(data.shippingAddress.city),
        state: sanitizeText(data.shippingAddress.state),
        postalCode: sanitizeText(data.shippingAddress.postalCode),
        country: sanitizeText(data.shippingAddress.country),
      }),
      JSON.stringify(verifiedItems),
      subtotal,
      shippingFee,
      total,
      data.paymentMethod,
      data.paymentMethod === 'cod' ? 'pending' : 'authorized',
      sanitizeText(data.notes),
      now,
      now,
    );

    db.exec('COMMIT');
    logAudit(req.user?.sub || null, 'ORDER_CREATED', 'order', orderNumber, req.ip || '');

    res.status(201).json({
      order: {
        id: orderId,
        orderNumber,
        subtotal,
        shippingFee,
        total,
        status: 'pending',
        items: verifiedItems,
        createdAt: now,
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'PRODUCT_UNAVAILABLE') {
      res.status(400).json({ error: 'One or more items in your cart are no longer available.' });
      return;
    }
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      res.status(400).json({ error: `Insufficient stock for ${msg.split(':')[1]}.` });
      return;
    }
    res.status(500).json({ error: 'Unable to process order right now.' });
  }
});

// Authenticated user's own order history
publicRouter.get('/my-orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, order_number AS orderNumber, items_json AS itemsJson, subtotal, shipping_fee AS shippingFee,
              total, payment_method AS paymentMethod, status, created_at AS createdAt
       FROM orders WHERE user_id = ? ORDER BY created_at DESC`,
    )
    .all(req.user!.sub) as Array<Record<string, unknown>>;

  res.json({
    orders: rows.map((r) => ({
      ...r,
      items: JSON.parse(String(r.itemsJson || '[]')),
    })),
  });
});

// Contact form (with honeypot anti-bot field)
publicRouter.post('/contact', formLimiter, (req, res) => {
  if (req.body?.website) {
    // Honeypot triggered by bot
    res.status(200).json({ ok: true });
    return;
  }
  const schema = z.object({
    name: z.string().min(2).max(100),
    email: z.string().email().max(120),
    subject: z.string().min(2).max(150),
    message: z.string().min(10).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all contact fields.' });
    return;
  }

  db.prepare(
    `INSERT INTO contact_messages (id, name, email, subject, message, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'unread', ?)`,
  ).run(
    crypto.randomUUID(),
    sanitizeText(parsed.data.name),
    parsed.data.email.toLowerCase().trim(),
    sanitizeText(parsed.data.subject),
    sanitizeText(parsed.data.message),
    new Date().toISOString(),
  );

  res.status(201).json({ ok: true });
});

// Newsletter subscription
publicRouter.post('/newsletter', formLimiter, (req, res) => {
  const schema = z.object({ email: z.string().email().max(120) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  db.prepare(
    `INSERT OR IGNORE INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?)`,
  ).run(crypto.randomUUID(), parsed.data.email.toLowerCase().trim(), new Date().toISOString());

  res.status(201).json({ ok: true });
});
