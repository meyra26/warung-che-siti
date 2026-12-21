import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { MenuCategory, MenuItem, Order, OrderItem, OrderStatus } from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'warung.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price_cents INTEGER NOT NULL,
    stock INTEGER NOT NULL,
    is_available INTEGER NOT NULL DEFAULT 1,
    image_url TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    pickup_time TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    total_cents INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    menu_item_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    unit_price_cents INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
  );
`);

export interface SeedMenuItem {
  slug: string;
  name: string;
  category: MenuCategory;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string | null;
}

export const STARTER_MENU: SeedMenuItem[] = [
  {
    slug: 'nasi-kerabu-ayam-percik',
    name: 'Nasi Kerabu Ayam Percik',
    category: 'Mains',
    description:
      'Signature butterfly-pea blue rice with grilled spiced coconut chicken, fresh ulam, salted egg, budu, and keropok.',
    priceCents: 850,
    stock: 1,
    imageUrl: '/src/assets/images/nasi_kerabu_percik_1797562941062.jpg',
  },
  {
    slug: 'nasi-kak-wok',
    name: 'Nasi Kak Wok',
    category: 'Mains',
    description:
      'Steamed white rice with crispy turmeric diced chicken, rich gulai curry gravy, cucumber, and fiery sambal.',
    priceCents: 700,
    stock: 12,
    imageUrl: '/src/assets/images/nasi_kak_wok_1797562939200.jpg',
  },
  {
    slug: 'roti-titab',
    name: 'Roti Titab',
    category: 'Kuih & Toast',
    description:
      'Kota Bharu kopitiam staple: thick golden toast topped with butter, four corners of pandan kaya, and a half-boiled egg.',
    priceCents: 600,
    stock: 8,
    imageUrl: '/src/assets/images/roti_titab_1797562940990.jpg',
  },
  {
    slug: 'laksam',
    name: 'Laksam',
    category: 'Mains',
    description:
      'Hand-rolled rice flour noodle coils in velvety coconut fish gravy, topped with fresh herbs and belacan sambal.',
    priceCents: 650,
    stock: 6,
    imageUrl: '/src/assets/images/kelantan_laksam_1797562939436.jpg',
  },
  {
    slug: 'nasi-tumpang',
    name: 'Nasi Tumpang',
    category: 'Mains',
    description:
      'Layered rice wrapped in a traditional banana-leaf cone with omelette, beef serunding, and rich curry.',
    priceCents: 500,
    stock: 5,
    imageUrl: null,
  },
  {
    slug: 'akok-3-pcs',
    name: 'Akok (3 pcs)',
    category: 'Kuih & Toast',
    description:
      'Traditional Kelantanese baked egg, coconut milk, and palm sugar custard pastries with caramelized edges.',
    priceCents: 400,
    stock: 10,
    imageUrl: '/src/assets/images/kelantan_akok_1797562939439.jpg',
  },
  {
    slug: 'teh-beng-caramel',
    name: 'Teh Beng Caramel',
    category: 'Drinks',
    description:
      'Iced Kelantanese milk tea layered with house-made palm sugar caramel and creamy foam.',
    priceCents: 450,
    stock: 15,
    imageUrl: '/src/assets/images/teh_beng_caramel_1797562941580.jpg',
  },
  {
    slug: 'kopi-o-ais',
    name: 'Kopi O Ais',
    category: 'Drinks',
    description:
      'Bold traditional kopitiam black coffee roasted with butter and sugar, served over crushed ice.',
    priceCents: 300,
    stock: 20,
    imageUrl: null,
  },
];

function seedMenuIfEmpty(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM menu_items').get() as { count: number };
  if (row.count > 0) return;

  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT INTO menu_items (slug, name, category, description, price_cents, stock, is_available, image_url, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const item of STARTER_MENU) {
      insert.run(
        item.slug,
        item.name,
        item.category,
        item.description,
        item.priceCents,
        item.stock,
        item.stock > 0 ? 1 : 0,
        item.imageUrl,
        now
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

seedMenuIfEmpty();

interface RawMenuRow {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  price_cents: number;
  stock: number;
  is_available: number;
  image_url: string | null;
  updated_at: string;
}

interface RawOrderRow {
  id: number;
  order_code: string;
  customer_name: string;
  pickup_time: string;
  notes: string;
  total_cents: number;
  status: string;
  created_at: string;
  updated_at: string;
}

interface RawOrderItemRow {
  id: number;
  order_id: number;
  menu_item_id: number;
  item_name: string;
  unit_price_cents: number;
  quantity: number;
}

export function mapMenuRow(row: RawMenuRow): MenuItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category as MenuCategory,
    description: row.description,
    priceCents: row.price_cents,
    stock: row.stock,
    isAvailable: row.is_available === 1 && row.stock > 0,
    imageUrl: row.image_url,
    updatedAt: row.updated_at,
  };
}

export function getAllMenuItems(): MenuItem[] {
  const rows = db.prepare('SELECT * FROM menu_items ORDER BY id ASC').all() as unknown as RawMenuRow[];
  return rows.map(mapMenuRow);
}

export function getMenuItemById(id: number): MenuItem | null {
  const row = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) as unknown as RawMenuRow | undefined;
  return row ? mapMenuRow(row) : null;
}

export function updateMenuItemAvailability(
  id: number,
  options: { isAvailable?: boolean; stock?: number }
): MenuItem | null {
  const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) as unknown as RawMenuRow | undefined;
  if (!existing) return null;

  let nextStock = existing.stock;
  let nextAvailable = existing.is_available === 1;

  if (typeof options.stock === 'number' && Number.isInteger(options.stock) && options.stock >= 0) {
    nextStock = options.stock;
    nextAvailable = nextStock > 0;
  }

  if (typeof options.isAvailable === 'boolean') {
    nextAvailable = options.isAvailable;
    if (nextAvailable && nextStock <= 0) {
      nextStock = 5;
    }
  }

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE menu_items SET stock = ?, is_available = ?, updated_at = ? WHERE id = ?'
  ).run(nextStock, nextAvailable ? 1 : 0, now, id);

  return getMenuItemById(id);
}

export function resetMenuToDemoSeed(): MenuItem[] {
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    UPDATE menu_items
    SET stock = ?, is_available = ?, updated_at = ?
    WHERE slug = ?
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const item of STARTER_MENU) {
      upsert.run(item.stock, item.stock > 0 ? 1 : 0, now, item.slug);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getAllMenuItems();
}

export function getAllOrders(): Order[] {
  const orderRows = db
    .prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 50')
    .all() as unknown as RawOrderRow[];

  if (orderRows.length === 0) return [];

  const itemRows = db
    .prepare('SELECT * FROM order_items ORDER BY id ASC')
    .all() as unknown as RawOrderItemRow[];

  const itemsByOrder = new Map<number, OrderItem[]>();
  for (const row of itemRows) {
    const list = itemsByOrder.get(row.order_id) ?? [];
    list.push({
      id: row.id,
      orderId: row.order_id,
      menuItemId: row.menu_item_id,
      itemName: row.item_name,
      unitPriceCents: row.unit_price_cents,
      quantity: row.quantity,
    });
    itemsByOrder.set(row.order_id, list);
  }

  return orderRows.map((o) => ({
    id: o.id,
    orderCode: o.order_code,
    customerName: o.customer_name,
    pickupTime: o.pickup_time,
    notes: o.notes,
    totalCents: o.total_cents,
    status: o.status as OrderStatus,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    items: itemsByOrder.get(o.id) ?? [],
  }));
}

export function getOrderById(orderId: number): Order | null {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as unknown as RawOrderRow | undefined;
  if (!row) return null;

  const itemRows = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(orderId) as unknown as RawOrderItemRow[];

  return {
    id: row.id,
    orderCode: row.order_code,
    customerName: row.customer_name,
    pickupTime: row.pickup_time,
    notes: row.notes,
    totalCents: row.total_cents,
    status: row.status as OrderStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: itemRows.map((i) => ({
      id: i.id,
      orderId: i.order_id,
      menuItemId: i.menu_item_id,
      itemName: i.item_name,
      unitPriceCents: i.unit_price_cents,
      quantity: i.quantity,
    })),
  };
}

export class OrderConflictError extends Error {
  code: string;
  itemId: number;
  itemName: string;
  availableStock?: number;

  constructor(
    message: string,
    code: string,
    itemId: number,
    itemName: string,
    availableStock?: number
  ) {
    super(message);
    this.code = code;
    this.itemId = itemId;
    this.itemName = itemName;
    this.availableStock = availableStock;
  }
}

export class OrderNotFoundError extends Error {}

export function placeOrderTransaction(input: {
  customerName: string;
  pickupTime: string;
  notes: string;
  items: Array<{ menuItemId: number; quantity: number }>;
}): Order {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    let totalCents = 0;
    const resolvedItems: Array<{
      menuItemId: number;
      itemName: string;
      unitPriceCents: number;
      quantity: number;
      nextStock: number;
    }> = [];

    for (const entry of input.items) {
      const row = db
        .prepare('SELECT * FROM menu_items WHERE id = ?')
        .get(entry.menuItemId) as unknown as RawMenuRow | undefined;

      if (!row) {
        throw new OrderNotFoundError(`Menu item #${entry.menuItemId} does not exist.`);
      }

      if (row.is_available !== 1 || row.stock <= 0) {
        throw new OrderConflictError(
          `Sorry, ${row.name} just sold out!`,
          'ITEM_SOLD_OUT',
          row.id,
          row.name,
          0
        );
      }

      if (row.stock < entry.quantity) {
        throw new OrderConflictError(
          `Only ${row.stock} portion${row.stock === 1 ? '' : 's'} of ${row.name} left!`,
          'INSUFFICIENT_STOCK',
          row.id,
          row.name,
          row.stock
        );
      }

      const nextStock = row.stock - entry.quantity;
      totalCents += row.price_cents * entry.quantity;
      resolvedItems.push({
        menuItemId: row.id,
        itemName: row.name,
        unitPriceCents: row.price_cents,
        quantity: entry.quantity,
        nextStock,
      });
    }

    const updateStockStmt = db.prepare(
      'UPDATE menu_items SET stock = ?, is_available = ?, updated_at = ? WHERE id = ?'
    );
    for (const item of resolvedItems) {
      updateStockStmt.run(item.nextStock, item.nextStock > 0 ? 1 : 0, now, item.menuItemId);
    }

    const tempCode = `WCS-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 90 + 10)}`;
    const orderResult = db
      .prepare(
        `INSERT INTO orders (order_code, customer_name, pickup_time, notes, total_cents, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?)`
      )
      .run(tempCode, input.customerName, input.pickupTime, input.notes, totalCents, now, now);

    const orderId = Number(orderResult.lastInsertRowid);
    const finalCode = `WCS-${String(1000 + orderId)}`;
    db.prepare('UPDATE orders SET order_code = ? WHERE id = ?').run(finalCode, orderId);

    const insertOrderItem = db.prepare(
      `INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price_cents, quantity)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const item of resolvedItems) {
      insertOrderItem.run(
        orderId,
        item.menuItemId,
        item.itemName,
        item.unitPriceCents,
        item.quantity
      );
    }

    db.exec('COMMIT');
    const created = getOrderById(orderId);
    if (!created) {
      throw new Error('Failed to load created order.');
    }
    return created;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function updateOrderStatus(orderId: number, status: OrderStatus): Order | null {
  const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(orderId) as
    | { id: number }
    | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(
    status,
    now,
    orderId
  );
  return getOrderById(orderId);
}
