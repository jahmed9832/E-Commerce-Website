import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { hashPassword } from './security.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new DatabaseSync(config.dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    phone TEXT DEFAULT '',
    address TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    sku TEXT NOT NULL UNIQUE,
    category_id TEXT NOT NULL,
    brand TEXT NOT NULL DEFAULT '',
    short_description TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL CHECK (price >= 0),
    compare_at_price REAL DEFAULT NULL,
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    rating_avg REAL NOT NULL DEFAULT 0,
    review_count INTEGER NOT NULL DEFAULT 0,
    badge TEXT NOT NULL DEFAULT '',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    images_json TEXT NOT NULL DEFAULT '[]',
    variants_json TEXT NOT NULL DEFAULT '[]',
    specs_json TEXT NOT NULL DEFAULT '[]',
    tags_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title TEXT NOT NULL DEFAULT '',
    comment TEXT NOT NULL,
    verified_purchase INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    user_id TEXT,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    shipping_address_json TEXT NOT NULL,
    items_json TEXT NOT NULL,
    subtotal REAL NOT NULL,
    shipping_fee REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cod',
    payment_status TEXT NOT NULL DEFAULT 'pending',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread','read','replied')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS store_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL DEFAULT '',
    target_id TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
  CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);
  CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
`);

export function logAudit(
  userId: string | null,
  action: string,
  targetType = '',
  targetId = '',
  ipAddress = '',
): void {
  const stmt = db.prepare(
    `INSERT INTO audit_logs (id, user_id, action, target_type, target_id, ip_address, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  stmt.run(
    crypto.randomUUID(),
    userId,
    action,
    targetType,
    targetId,
    ipAddress,
    new Date().toISOString(),
  );
}

export function seedDatabase(): void {
  const now = new Date().toISOString();

  // 1. Ensure initial admin exists
  const adminRow = db
    .prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`)
    .get() as { id: string } | undefined;

  if (!adminRow) {
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, 'admin', ?)`,
    ).run(
      crypto.randomUUID(),
      config.adminSeed.name,
      config.adminSeed.email.toLowerCase(),
      hashPassword(config.adminSeed.password),
      now,
    );
  }

  // 2. Seed store settings if empty
  const settingsCount = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM store_settings`).get() as { cnt: number }
  ).cnt;

  if (settingsCount === 0) {
    const defaultSettings: Record<string, string> = {
      storeName: 'Three Star Corner',
      tagline: 'Curated Everyday Excellence',
      supportEmail: 'concierge@threestarcorner.com',
      supportPhone: '+1 (555) 234-8910',
      currencySymbol: '$',
      freeShippingThreshold: '120',
      flatShippingFee: '9.99',
      announcementText: 'Complimentary express shipping on orders over $120',
      heroTitle: 'Objects crafted for deliberate living.',
      heroSubtitle:
        'A curated marketplace of precision electronics, architectural home goods, tailored essentials, and daily carry.',
    };
    const insertSetting = db.prepare(
      `INSERT INTO store_settings (key, value, updated_at) VALUES (?, ?, ?)`,
    );
    for (const [k, v] of Object.entries(defaultSettings)) {
      insertSetting.run(k, v, now);
    }
  }

  // 3. Seed categories & products if empty
  const catCount = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM categories`).get() as { cnt: number }
  ).cnt;

  if (catCount === 0) {
    const categories = [
      {
        id: 'cat-electronics',
        name: 'Audio & Tech',
        slug: 'audio-tech',
        description: 'Precision acoustics, desk hardware, and everyday smart essentials.',
        image_url:
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
        sort_order: 1,
      },
      {
        id: 'cat-home',
        name: 'Home & Living',
        slug: 'home-living',
        description: 'Architectural lighting, ceramics, and tactile textiles for calm spaces.',
        image_url:
          'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=80',
        sort_order: 2,
      },
      {
        id: 'cat-carry',
        name: 'Bags & Carry',
        slug: 'bags-carry',
        description: 'Full-grain leather goods, weatherproof packs, and modular travel gear.',
        image_url:
          'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80',
        sort_order: 3,
      },
      {
        id: 'cat-watches',
        name: 'Timepieces',
        slug: 'timepieces',
        description: 'Minimalist mechanical and quartz watches built for decades.',
        image_url:
          'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=900&q=80',
        sort_order: 4,
      },
      {
        id: 'cat-workspace',
        name: 'Workspace',
        slug: 'workspace',
        description: 'Ergonomic desk mats, machined pens, and tactile productivity tools.',
        image_url:
          'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=900&q=80',
        sort_order: 5,
      },
    ];

    const insertCat = db.prepare(
      `INSERT INTO categories (id, name, slug, description, image_url, sort_order, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
    );
    for (const c of categories) {
      insertCat.run(c.id, c.name, c.slug, c.description, c.image_url, c.sort_order, now);
    }

    const products = [
      {
        id: 'prod-studio-anc',
        title: 'Aether Reference Wireless Headphones',
        slug: 'aether-reference-wireless-headphones',
        sku: 'TSC-AUD-001',
        category_id: 'cat-electronics',
        brand: 'Aether Acoustics',
        short_description: '40mm beryllium drivers with adaptive hybrid noise cancellation and 42-hour battery.',
        description:
          'Engineered for critical listening and long-haul focus. Machined anodized aluminum yokes pair with memory-foam lambskin earpads and lossless USB-C DAC playback.',
        price: 289.0,
        compare_at_price: 349.0,
        stock: 24,
        rating_avg: 4.9,
        review_count: 2,
        badge: 'Bestseller',
        is_featured: 1,
        images: [
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Obsidian Matte', 'Warm Silver'],
        specs: [
          { label: 'Driver', value: '40mm Beryllium Dynamic' },
          { label: 'Battery', value: '42 Hours (ANC On)' },
          { label: 'Connectivity', value: 'Bluetooth 5.4 / USB-C Lossless' },
        ],
        tags: ['wireless', 'anc', 'audio', 'studio'],
      },
      {
        id: 'prod-chrono-watch',
        title: 'Solstice Automatic Field Watch 38mm',
        slug: 'solstice-automatic-field-watch-38mm',
        sku: 'TSC-WTC-002',
        category_id: 'cat-watches',
        brand: 'Solstice Horology',
        short_description: 'Sapphire crystal, 100m water resistance, and Japanese automatic movement.',
        description:
          'A balanced 38mm brushed 316L steel case housing a 24-jewel automatic caliber with 41-hour power reserve and vegetable-tanned Italian calfskin strap.',
        price: 395.0,
        compare_at_price: null,
        stock: 14,
        rating_avg: 4.8,
        review_count: 1,
        badge: 'New',
        is_featured: 1,
        images: [
          'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Cognac Strap', 'Slate Steel'],
        specs: [
          { label: 'Case Diameter', value: '38mm x 10.6mm' },
          { label: 'Crystal', value: 'Domed Sapphire (AR Coated)' },
          { label: 'Water Resistance', value: '10 ATM / 100m' },
        ],
        tags: ['watch', 'automatic', 'sapphire', 'gift'],
      },
      {
        id: 'prod-alabaster-lamp',
        title: 'Kanso Architectural Table Lamp',
        slug: 'kanso-architectural-table-lamp',
        sku: 'TSC-HOM-003',
        category_id: 'cat-home',
        brand: 'Kanso Studio',
        short_description: 'Spun brass shade with warm 2700K stepless rotary dimmer.',
        description:
          'Designed to cast a glare-free pool of warm ambient light across reading nooks and bedside tables. Weighted travertine base with braided linen cord.',
        price: 165.0,
        compare_at_price: 195.0,
        stock: 19,
        rating_avg: 4.7,
        review_count: 1,
        badge: 'Sale',
        is_featured: 1,
        images: [
          'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Brushed Brass', 'Matte Chalk'],
        specs: [
          { label: 'Color Temp', value: '2700K Warm Dim' },
          { label: 'Materials', value: 'Spun Brass & Travertine' },
          { label: 'Dimensions', value: '28cm H x 22cm W' },
        ],
        tags: ['lighting', 'lamp', 'decor', 'home'],
      },
      {
        id: 'prod-weekender-pack',
        title: 'Nomad Waxed Canvas Weekender 32L',
        slug: 'nomad-waxed-canvas-weekender-32l',
        sku: 'TSC-BAG-004',
        category_id: 'cat-carry',
        brand: 'Nomad Atelier',
        short_description: 'Water-repellent 18oz Martexin waxed canvas with padded 16" laptop vault.',
        description:
          'Built to transition effortlessly from daily studio commute to three-day escapes. Features solid brass YKK Excella zippers and full-grain bridle leather handles.',
        price: 215.0,
        compare_at_price: null,
        stock: 31,
        rating_avg: 4.9,
        review_count: 1,
        badge: 'Limited',
        is_featured: 1,
        images: [
          'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Field Olive', 'Charcoal'],
        specs: [
          { label: 'Capacity', value: '32 Liters (Carry-on Compliant)' },
          { label: 'Fabric', value: '18oz Waxed Cotton Canvas' },
          { label: 'Laptop Sleeve', value: 'Up to 16" Suspended' },
        ],
        tags: ['travel', 'backpack', 'leather', 'canvas'],
      },
      {
        id: 'prod-mech-keyboard',
        title: 'Monolith 75% CNC Mechanical Keyboard',
        slug: 'monolith-75-cnc-mechanical-keyboard',
        sku: 'TSC-WRK-005',
        category_id: 'cat-workspace',
        brand: 'Monolith Peripherals',
        short_description: 'Gasket-mounted CNC aluminum chassis with hot-swappable tactile switches.',
        description:
          'Acoustic perfection for writers and engineers. Triple-mode wireless/wired connectivity, PBT dye-sub keycaps, and QMK/VIA programmability.',
        price: 229.0,
        compare_at_price: 259.0,
        stock: 16,
        rating_avg: 4.8,
        review_count: 0,
        badge: 'Hot',
        is_featured: 1,
        images: [
          'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Anodized Slate', 'Warm Ivory'],
        specs: [
          { label: 'Layout', value: '75% Compact (84 Keys)' },
          { label: 'Chassis', value: '6063 CNC Aluminum' },
          { label: 'Connectivity', value: 'USB-C / 2.4GHz / Bluetooth 5.1' },
        ],
        tags: ['keyboard', 'desk', 'workspace', 'tech'],
      },
      {
        id: 'prod-ceramic-pour-over',
        title: 'Kuro Stoneware Pour-Over Coffee Set',
        slug: 'kuro-stoneware-pour-over-coffee-set',
        sku: 'TSC-HOM-006',
        category_id: 'cat-home',
        brand: 'Kuro Kiln',
        short_description: 'Hand-thrown matte stoneware dripper and 600ml server carafe.',
        description:
          'Fired at 1250°C for superior heat retention during extraction. Includes ribbed V-cone dripper and matching insulated server.',
        price: 78.0,
        compare_at_price: null,
        stock: 42,
        rating_avg: 4.6,
        review_count: 0,
        badge: '',
        is_featured: 0,
        images: [
          'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Speckled Sand', 'Basalt Black'],
        specs: [
          { label: 'Capacity', value: '600ml (2-4 Cups)' },
          { label: 'Material', value: 'High-Fire Stoneware' },
          { label: 'Care', value: 'Dishwasher Safe' },
        ],
        tags: ['coffee', 'ceramic', 'kitchen', 'home'],
      },
      {
        id: 'prod-gan-charger',
        title: 'Volt 140W GaN Desktop Charging Station',
        slug: 'volt-140w-gan-desktop-charging-station',
        sku: 'TSC-AUD-007',
        category_id: 'cat-electronics',
        brand: 'Volt Labs',
        short_description: '4-port USB-C PD 3.1 desktop hub with real-time wattage OLED display.',
        description:
          'Power your laptop, tablet, and phone simultaneously from a single compact aluminum block with active thermal protection.',
        price: 94.0,
        compare_at_price: 115.0,
        stock: 38,
        rating_avg: 4.7,
        review_count: 0,
        badge: 'Sale',
        is_featured: 0,
        images: [
          'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Space Gray'],
        specs: [
          { label: 'Max Output', value: '140W PD 3.1' },
          { label: 'Ports', value: '3x USB-C + 1x USB-A' },
          { label: 'Safety', value: 'GaN III Over-Temp Shield' },
        ],
        tags: ['charger', 'usb-c', 'tech', 'workspace'],
      },
      {
        id: 'prod-desk-mat',
        title: 'Atelier Merino Wool & Leather Desk Mat',
        slug: 'atelier-merino-wool-leather-desk-mat',
        sku: 'TSC-WRK-008',
        category_id: 'cat-workspace',
        brand: 'Atelier Goods',
        short_description: '3mm German Merino felt topped with vegetable-tanned leather cable rail.',
        description:
          'Defines your workspace with warmth and acoustic dampening. Naturally stain-resistant and soft on wrists during long creative sessions.',
        price: 68.0,
        compare_at_price: null,
        stock: 50,
        rating_avg: 4.8,
        review_count: 0,
        badge: 'New',
        is_featured: 0,
        images: [
          'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1000&q=80',
        ],
        variants: ['Heather Charcoal (90x40cm)', 'Warm Oatmeal (90x40cm)'],
        specs: [
          { label: 'Dimensions', value: '90cm x 40cm x 3mm' },
          { label: 'Material', value: '100% Merino Felt + Full-Grain Trim' },
        ],
        tags: ['desk', 'felt', 'workspace', 'minimal'],
      },
    ];

    const insertProd = db.prepare(
      `INSERT INTO products (
        id, title, slug, sku, category_id, brand, short_description, description,
        price, compare_at_price, stock, rating_avg, review_count, badge, is_featured, is_active,
        images_json, variants_json, specs_json, tags_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
    );

    for (const p of products) {
      insertProd.run(
        p.id,
        p.title,
        p.slug,
        p.sku,
        p.category_id,
        p.brand,
        p.short_description,
        p.description,
        p.price,
        p.compare_at_price,
        p.stock,
        p.rating_avg,
        p.review_count,
        p.badge,
        p.is_featured,
        JSON.stringify(p.images),
        JSON.stringify(p.variants),
        JSON.stringify(p.specs),
        JSON.stringify(p.tags),
        now,
        now,
      );
    }

    // Seed a demo customer + reviews so product pages look rich immediately
    const demoCustomerId = 'user-demo-customer';
    db.prepare(
      `INSERT OR IGNORE INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, 'customer', ?)`,
    ).run(
      demoCustomerId,
      'Elena Vance',
      'elena@example.com',
      hashPassword('CustomerDemo2026!'),
      now,
    );

    const insertReview = db.prepare(
      `INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, comment, verified_purchase, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    );
    insertReview.run(
      crypto.randomUUID(),
      'prod-studio-anc',
      demoCustomerId,
      'Elena Vance',
      5,
      'Studio clarity without fatigue',
      'The clamping force is spot-on and the USB-C DAC mode makes lossless tracks sound effortless.',
      now,
    );
    insertReview.run(
      crypto.randomUUID(),
      'prod-chrono-watch',
      demoCustomerId,
      'Marcus Chen',
      5,
      'Wears like a dream at 38mm',
      'Proportions are classic and the sapphire clarity is remarkable for the price.',
      now,
    );
    insertReview.run(
      crypto.randomUUID(),
      'prod-alabaster-lamp',
      demoCustomerId,
      'Sora Takahashi',
      5,
      'Warm, sculptural glow',
      'The rotary dimmer feels solid and the travertine base anchors my desk nicely.',
      now,
    );
  }
}
