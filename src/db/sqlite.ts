import initSqlJs, {type Database, type SqlJsStatic} from 'sql.js';
import type {
  AdminUser,
  BusinessSettings,
  CartItem,
  DashboardMetrics,
  Invoice,
  InvoiceItem,
  Product,
  ProductInput,
  StockMovement,
} from '../types/models';
import {generateSalt, hashPassword, verifyPassword} from '../utils/crypto';

const IDB_NAME = 'trust_mobile_offline_storage';
const IDB_STORE = 'sqlite_blobs';
const IDB_KEY = 'main_database_v1';

declare global {
  interface Window {
    electronBridge?: {
      isElectron: boolean;
      platform: string;
      saveBackupBytes?: (bytes: Uint8Array) => Promise<boolean>;
      loadBackupBytes?: () => Promise<Uint8Array | null>;
    };
  }
}

let sqlJsInstance: SqlJsStatic | null = null;
let dbInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadPersistedBytes(): Promise<Uint8Array | null> {
  try {
    const idb = await openIdb();
    const result = await new Promise<Uint8Array | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        if (req.result instanceof Uint8Array) {
          resolve(req.result);
        } else if (req.result instanceof ArrayBuffer) {
          resolve(new Uint8Array(req.result));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
    if (result && result.length > 0) return result;
  } catch {
    // Fallback to Electron bridge if IndexedDB fails
  }

  if (window.electronBridge?.loadBackupBytes) {
    try {
      const diskBytes = await window.electronBridge.loadBackupBytes();
      if (diskBytes && diskBytes.length > 0) return diskBytes;
    } catch {
      // Ignore bridge read failures
    }
  }
  return null;
}

async function persistDatabase(db: Database): Promise<void> {
  const bytes = db.export();
  try {
    const idb = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(bytes, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to persist SQLite database to IndexedDB:', err);
  }

  if (window.electronBridge?.saveBackupBytes) {
    try {
      await window.electronBridge.saveBackupBytes(bytes);
    } catch {
      // Non-fatal if Electron disk mirror fails
    }
  }
}

function createSchema(db: Database): void {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      role TEXT NOT NULL DEFAULT 'Administrator',
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS business_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand_model TEXT NOT NULL DEFAULT '',
      cost_price REAL NOT NULL DEFAULT 0,
      selling_price REAL NOT NULL DEFAULT 0,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5,
      supplier TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'Cash',
      subtotal REAL NOT NULL DEFAULT 0,
      discount_percent REAL NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      tax_percent REAL NOT NULL DEFAULT 0,
      tax_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      total_cost REAL NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL DEFAULT 0,
      change_given REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Paid',
      cashier_name TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      sku TEXT NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_cost REAL NOT NULL,
      unit_price REAL NOT NULL,
      line_total REAL NOT NULL,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      change_qty INTEGER NOT NULL,
      reason TEXT NOT NULL,
      reference_code TEXT NOT NULL DEFAULT '',
      performed_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const defaults: Record<string, string> = {
    business_name: 'TRUST MOBILE SERVICING & TRAINING CENTER',
    tagline: 'মোবাইল হার্ডওয়্যার সার্ভিসিং, জেনুইন পার্টস ও প্রফেশনাল টেকনিক্যাল ট্রেনিং সেন্টার',
    address: 'দোকান নং ১৪, টেক প্লাজা, মিরপুর-১০, ঢাকা-১২১৬, বাংলাদেশ',
    phone: '+880 1700-000000',
    email: 'admin@trustmobilebd.local',
    currency_symbol: '৳',
    default_tax_rate: '0',
    invoice_prefix: 'TM-INV-',
    invoice_footer:
      'TRUST MOBILE SERVICING & TRAINING CENTER-এ আসার জন্য ধন্যবাদ। অরিজিনাল ইনভয়েসসহ রিপ্লেসমেন্ট পার্টসে ৩০ দিনের ওয়ারেন্টি প্রযোজ্য।',
  };

  const stmt = db.prepare('INSERT OR IGNORE INTO business_settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(defaults)) {
    stmt.run([key, value]);
  }
  stmt.free();

  // Migrate untouched initial US defaults to Bangladesh (৳) defaults
  const curSym = queryOne<{value: string}>(
    db,
    "SELECT value FROM business_settings WHERE key = 'currency_symbol'"
  );
  const curPhone = queryOne<{value: string}>(
    db,
    "SELECT value FROM business_settings WHERE key = 'phone'"
  );
  if (curSym?.value === '$' && curPhone?.value === '+1 (555) 248-9010') {
    const upd = db.prepare('INSERT OR REPLACE INTO business_settings (key, value) VALUES (?, ?)');
    for (const [key, value] of Object.entries(defaults)) {
      upd.run([key, value]);
    }
    upd.free();
  }
}

function queryAll<T>(db: Database, sql: string, params: (string | number | null)[] = []): T[] {
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return rows;
}

function queryOne<T>(db: Database, sql: string, params: (string | number | null)[] = []): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!sqlJsInstance) {
      const wasmPath =
        typeof window !== 'undefined' && window.location.protocol === 'file:'
          ? './sql-wasm.wasm'
          : '/sql-wasm.wasm';
      sqlJsInstance = await initSqlJs({
        locateFile: () => wasmPath,
      });
    }

    const saved = await loadPersistedBytes();
    const db = saved ? new sqlJsInstance.Database(saved) : new sqlJsInstance.Database();
    createSchema(db);
    await persistDatabase(db);
    dbInstance = db;
    return db;
  })();

  return initPromise;
}

// ---------- Admin Authentication & Management ----------

export async function getAdminCount(): Promise<number> {
  const db = await getDb();
  const row = queryOne<{cnt: number}>(db, 'SELECT COUNT(*) AS cnt FROM admins');
  return Number(row?.cnt ?? 0);
}

export async function listAdmins(): Promise<AdminUser[]> {
  const db = await getDb();
  return queryAll<AdminUser>(
    db,
    'SELECT id, full_name, username, email, role, created_at, last_login_at FROM admins ORDER BY id ASC'
  );
}

export async function getAdminById(id: number): Promise<AdminUser | null> {
  const db = await getDb();
  return queryOne<AdminUser>(
    db,
    'SELECT id, full_name, username, email, role, created_at, last_login_at FROM admins WHERE id = ?',
    [id]
  );
}

export async function registerAdmin(input: {
  full_name: string;
  username: string;
  email: string;
  password: string;
  role?: string;
}): Promise<AdminUser> {
  const db = await getDb();
  const fullName = input.full_name.trim();
  const username = input.username.trim();
  const email = input.email.trim().toLowerCase();
  const role = (input.role || 'Administrator').trim();

  if (!fullName || !username || !email || input.password.length < 4) {
    throw new Error('All fields are required and password must be at least 4 characters.');
  }

  const existing = queryOne<{id: number}>(
    db,
    'SELECT id FROM admins WHERE username = ? OR email = ?',
    [username, email]
  );
  if (existing) {
    throw new Error('An admin account with that username or email already exists.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(input.password, salt);
  const now = new Date().toISOString();

  db.run(
    `INSERT INTO admins (full_name, username, email, role, password_hash, salt, created_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [fullName, username, email, role, passwordHash, salt, now, now]
  );

  const created = queryOne<AdminUser>(
    db,
    'SELECT id, full_name, username, email, role, created_at, last_login_at FROM admins WHERE username = ?',
    [username]
  );
  if (!created) throw new Error('Failed to retrieve newly created admin account.');
  await persistDatabase(db);
  return created;
}

export async function loginAdmin(identifier: string, password: string): Promise<AdminUser> {
  const db = await getDb();
  const cleanId = identifier.trim();
  if (!cleanId || !password) {
    throw new Error('Please enter your username/email and password.');
  }

  const record = queryOne<AdminUser & {password_hash: string; salt: string}>(
    db,
    'SELECT * FROM admins WHERE username = ? OR email = ?',
    [cleanId, cleanId]
  );

  if (!record) {
    throw new Error('Invalid username/email or password.');
  }

  const valid = await verifyPassword(password, record.salt, record.password_hash);
  if (!valid) {
    throw new Error('Invalid username/email or password.');
  }

  const now = new Date().toISOString();
  db.run('UPDATE admins SET last_login_at = ? WHERE id = ?', [now, record.id]);
  await persistDatabase(db);

  return {
    id: record.id,
    full_name: record.full_name,
    username: record.username,
    email: record.email,
    role: record.role,
    created_at: record.created_at,
    last_login_at: now,
  };
}

export async function changeAdminPassword(
  adminId: number,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 4) {
    throw new Error('New password must be at least 4 characters.');
  }
  const db = await getDb();
  const record = queryOne<{id: number; password_hash: string; salt: string}>(
    db,
    'SELECT id, password_hash, salt FROM admins WHERE id = ?',
    [adminId]
  );
  if (!record) throw new Error('Admin account not found.');

  const valid = await verifyPassword(currentPassword, record.salt, record.password_hash);
  if (!valid) throw new Error('Current password is incorrect.');

  const salt = generateSalt();
  const hash = await hashPassword(newPassword, salt);
  db.run('UPDATE admins SET password_hash = ?, salt = ? WHERE id = ?', [hash, salt, adminId]);
  await persistDatabase(db);
}

export async function deleteAdmin(adminId: number, currentAdminId: number): Promise<void> {
  if (adminId === currentAdminId) {
    throw new Error('You cannot delete the currently signed-in admin account.');
  }
  const db = await getDb();
  const count = await getAdminCount();
  if (count <= 1) {
    throw new Error('At least one admin account must remain in the system.');
  }
  db.run('DELETE FROM admins WHERE id = ?', [adminId]);
  await persistDatabase(db);
}

// ---------- Business Settings ----------

export async function getBusinessSettings(): Promise<BusinessSettings> {
  const db = await getDb();
  const rows = queryAll<{key: string; value: string}>(db, 'SELECT key, value FROM business_settings');
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  return {
    business_name: map.business_name || 'TRUST MOBILE SERVICING & TRAINING CENTER',
    tagline:
      map.tagline ||
      'মোবাইল হার্ডওয়্যার সার্ভিসিং, জেনুইন পার্টস ও প্রফেশনাল টেকনিক্যাল ট্রেনিং সেন্টার',
    address: map.address || 'দোকান নং ১৪, টেক প্লাজা, মিরপুর-১০, ঢাকা-১২১৬, বাংলাদেশ',
    phone: map.phone || '+880 1700-000000',
    email: map.email || 'admin@trustmobilebd.local',
    currency_symbol: map.currency_symbol || '৳',
    default_tax_rate: Number(map.default_tax_rate ?? 0) || 0,
    invoice_prefix: map.invoice_prefix || 'TM-INV-',
    invoice_footer: map.invoice_footer || '',
  };
}

export async function saveBusinessSettings(settings: BusinessSettings): Promise<BusinessSettings> {
  const db = await getDb();
  const pairs: Array<[string, string]> = [
    ['business_name', settings.business_name.trim() || 'TRUST MOBILE SERVICING & TRAINING CENTER'],
    ['tagline', settings.tagline.trim()],
    ['address', settings.address.trim()],
    ['phone', settings.phone.trim()],
    ['email', settings.email.trim()],
    ['currency_symbol', settings.currency_symbol.trim() || '৳'],
    ['default_tax_rate', String(Math.max(0, Number(settings.default_tax_rate) || 0))],
    ['invoice_prefix', settings.invoice_prefix.trim() || 'TM-INV-'],
    ['invoice_footer', settings.invoice_footer.trim()],
  ];

  const stmt = db.prepare('INSERT OR REPLACE INTO business_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of pairs) stmt.run([k, v]);
  stmt.free();

  await persistDatabase(db);
  return getBusinessSettings();
}

// ---------- Inventory & Stock Management ----------

export async function listProducts(): Promise<Product[]> {
  const db = await getDb();
  return queryAll<Product>(db, 'SELECT * FROM products ORDER BY id DESC');
}

export async function createProduct(input: ProductInput, actorName: string): Promise<Product> {
  const db = await getDb();
  const sku = input.sku.trim().toUpperCase();
  const name = input.name.trim();
  if (!sku || !name) throw new Error('SKU and Product Name are required.');

  const duplicate = queryOne<{id: number}>(db, 'SELECT id FROM products WHERE sku = ?', [sku]);
  if (duplicate) throw new Error(`A product with SKU "${sku}" already exists.`);

  const now = new Date().toISOString();
  const qty = Math.max(0, Math.floor(Number(input.stock_qty) || 0));
  const threshold = Math.max(0, Math.floor(Number(input.low_stock_threshold) || 0));
  const cost = Math.max(0, Number(input.cost_price) || 0);
  const price = Math.max(0, Number(input.selling_price) || 0);

  db.run(
    `INSERT INTO products (sku, name, category, brand_model, cost_price, selling_price, stock_qty, low_stock_threshold, supplier, notes, updated_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sku,
      name,
      input.category.trim() || 'Accessories & Protection',
      input.brand_model.trim(),
      cost,
      price,
      qty,
      threshold,
      input.supplier.trim(),
      input.notes.trim(),
      now,
      now,
    ]
  );

  const created = queryOne<Product>(db, 'SELECT * FROM products WHERE sku = ?', [sku]);
  if (!created) throw new Error('Failed to create product.');

  if (qty > 0) {
    db.run(
      `INSERT INTO stock_movements (product_id, product_name, change_qty, reason, reference_code, performed_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [created.id, created.name, qty, 'Initial Stock', created.sku, actorName, now]
    );
  }

  await persistDatabase(db);
  return created;
}

export async function updateProduct(
  id: number,
  input: ProductInput,
  actorName: string
): Promise<Product> {
  const db = await getDb();
  const existing = queryOne<Product>(db, 'SELECT * FROM products WHERE id = ?', [id]);
  if (!existing) throw new Error('Product not found.');

  const sku = input.sku.trim().toUpperCase();
  const name = input.name.trim();
  if (!sku || !name) throw new Error('SKU and Product Name are required.');

  const duplicate = queryOne<{id: number}>(
    db,
    'SELECT id FROM products WHERE sku = ? AND id != ?',
    [sku, id]
  );
  if (duplicate) throw new Error(`Another product already uses SKU "${sku}".`);

  const now = new Date().toISOString();
  const nextQty = Math.max(0, Math.floor(Number(input.stock_qty) || 0));
  const delta = nextQty - existing.stock_qty;

  db.run(
    `UPDATE products
     SET sku = ?, name = ?, category = ?, brand_model = ?, cost_price = ?, selling_price = ?,
         stock_qty = ?, low_stock_threshold = ?, supplier = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      sku,
      name,
      input.category.trim() || existing.category,
      input.brand_model.trim(),
      Math.max(0, Number(input.cost_price) || 0),
      Math.max(0, Number(input.selling_price) || 0),
      nextQty,
      Math.max(0, Math.floor(Number(input.low_stock_threshold) || 0)),
      input.supplier.trim(),
      input.notes.trim(),
      now,
      id,
    ]
  );

  if (delta !== 0) {
    db.run(
      `INSERT INTO stock_movements (product_id, product_name, change_qty, reason, reference_code, performed_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, name, delta, delta > 0 ? 'Restock' : 'Manual Adjustment', sku, actorName, now]
    );
  }

  await persistDatabase(db);
  const updated = queryOne<Product>(db, 'SELECT * FROM products WHERE id = ?', [id]);
  if (!updated) throw new Error('Product update failed.');
  return updated;
}

export async function adjustProductStock(
  id: number,
  delta: number,
  reason: string,
  actorName: string
): Promise<Product> {
  const db = await getDb();
  const existing = queryOne<Product>(db, 'SELECT * FROM products WHERE id = ?', [id]);
  if (!existing) throw new Error('Product not found.');

  const nextQty = Math.max(0, existing.stock_qty + Math.trunc(delta));
  const actualDelta = nextQty - existing.stock_qty;
  const now = new Date().toISOString();

  db.run('UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?', [nextQty, now, id]);
  if (actualDelta !== 0) {
    db.run(
      `INSERT INTO stock_movements (product_id, product_name, change_qty, reason, reference_code, performed_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, existing.name, actualDelta, reason, existing.sku, actorName, now]
    );
  }

  await persistDatabase(db);
  const updated = queryOne<Product>(db, 'SELECT * FROM products WHERE id = ?', [id]);
  if (!updated) throw new Error('Failed to read updated product.');
  return updated;
}

export async function deleteProduct(id: number): Promise<void> {
  const db = await getDb();
  db.run('DELETE FROM products WHERE id = ?', [id]);
  await persistDatabase(db);
}

export async function listStockMovements(limit = 50): Promise<StockMovement[]> {
  const db = await getDb();
  return queryAll<StockMovement>(
    db,
    'SELECT * FROM stock_movements ORDER BY id DESC LIMIT ?',
    [limit]
  );
}

// ---------- Sales & Invoicing ----------

export async function listInvoices(): Promise<Invoice[]> {
  const db = await getDb();
  const invoices = queryAll<Invoice>(db, 'SELECT * FROM invoices ORDER BY id DESC');
  const allItems = queryAll<InvoiceItem>(db, 'SELECT * FROM invoice_items ORDER BY id ASC');
  const byInvoice = new Map<number, InvoiceItem[]>();
  for (const item of allItems) {
    const arr = byInvoice.get(item.invoice_id) ?? [];
    arr.push(item);
    byInvoice.set(item.invoice_id, arr);
  }
  return invoices.map((inv) => ({
    ...inv,
    items: byInvoice.get(inv.id) ?? [],
  }));
}

export async function createSaleInvoice(params: {
  items: CartItem[];
  customer_name: string;
  customer_phone: string;
  payment_method: string;
  discount_percent: number;
  tax_percent: number;
  amount_paid: number;
  cashier_name: string;
  notes?: string;
}): Promise<Invoice> {
  const db = await getDb();
  if (params.items.length === 0) {
    throw new Error('Cannot complete checkout with an empty cart.');
  }

  const settings = await getBusinessSettings();
  const now = new Date().toISOString();

  // Verify stock availability upfront
  for (const item of params.items) {
    const prod = queryOne<Product>(db, 'SELECT * FROM products WHERE id = ?', [item.product.id]);
    if (!prod) {
      throw new Error(`Product "${item.product.name}" is no longer in inventory.`);
    }
    if (item.quantity <= 0) {
      throw new Error(`Invalid quantity for "${prod.name}".`);
    }
    if (prod.stock_qty < item.quantity) {
      throw new Error(
        `Insufficient stock for "${prod.name}". Available: ${prod.stock_qty}, requested: ${item.quantity}.`
      );
    }
  }

  // Generate sequential invoice number
  const lastRow = queryOne<{max_id: number | null}>(db, 'SELECT MAX(id) AS max_id FROM invoices');
  const nextNum = (Number(lastRow?.max_id ?? 0) + 1).toString().padStart(4, '0');
  const invoiceNumber = `${settings.invoice_prefix}${nextNum}`;

  const subtotal = params.items.reduce((sum, it) => sum + it.unit_price * it.quantity, 0);
  const discountPct = Math.min(100, Math.max(0, Number(params.discount_percent) || 0));
  const discountAmount = Number(((subtotal * discountPct) / 100).toFixed(2));
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxPct = Math.max(0, Number(params.tax_percent) || 0);
  const taxAmount = Number(((taxable * taxPct) / 100).toFixed(2));
  const totalAmount = Number((taxable + taxAmount).toFixed(2));
  const totalCost = params.items.reduce((sum, it) => sum + it.product.cost_price * it.quantity, 0);
  const amountPaid = Math.max(totalAmount, Number(params.amount_paid) || totalAmount);
  const changeGiven = Number(Math.max(0, amountPaid - totalAmount).toFixed(2));

  db.run('BEGIN TRANSACTION');
  try {
    db.run(
      `INSERT INTO invoices (
        invoice_number, customer_name, customer_phone, payment_method,
        subtotal, discount_percent, discount_amount, tax_percent, tax_amount,
        total_amount, total_cost, amount_paid, change_given, status,
        cashier_name, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Paid', ?, ?, ?)`,
      [
        invoiceNumber,
        params.customer_name.trim() || 'Walk-in Customer',
        params.customer_phone.trim(),
        params.payment_method || 'Cash',
        Number(subtotal.toFixed(2)),
        discountPct,
        discountAmount,
        taxPct,
        taxAmount,
        totalAmount,
        Number(totalCost.toFixed(2)),
        Number(amountPaid.toFixed(2)),
        changeGiven,
        params.cashier_name,
        (params.notes || '').trim(),
        now,
      ]
    );

    const createdInvoice = queryOne<Invoice>(
      db,
      'SELECT * FROM invoices WHERE invoice_number = ?',
      [invoiceNumber]
    );
    if (!createdInvoice) throw new Error('Failed to store invoice header.');

    for (const item of params.items) {
      const lineTotal = Number((item.unit_price * item.quantity).toFixed(2));
      db.run(
        `INSERT INTO invoice_items (invoice_id, product_id, sku, product_name, quantity, unit_cost, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          createdInvoice.id,
          item.product.id,
          item.product.sku,
          item.product.name,
          item.quantity,
          item.product.cost_price,
          item.unit_price,
          lineTotal,
        ]
      );

      db.run('UPDATE products SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ?', [
        item.quantity,
        now,
        item.product.id,
      ]);

      db.run(
        `INSERT INTO stock_movements (product_id, product_name, change_qty, reason, reference_code, performed_by, created_at)
         VALUES (?, ?, ?, 'Sale', ?, ?, ?)`,
        [item.product.id, item.product.name, -item.quantity, invoiceNumber, params.cashier_name, now]
      );
    }

    db.run('COMMIT');
    await persistDatabase(db);

    const items = queryAll<InvoiceItem>(
      db,
      'SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id ASC',
      [createdInvoice.id]
    );
    return {...createdInvoice, items};
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}

export async function voidInvoice(invoiceId: number, actorName: string): Promise<void> {
  const db = await getDb();
  const inv = queryOne<Invoice>(db, 'SELECT * FROM invoices WHERE id = ?', [invoiceId]);
  if (!inv) throw new Error('Invoice not found.');
  if (inv.status === 'Voided') throw new Error('Invoice is already voided.');

  const items = queryAll<InvoiceItem>(db, 'SELECT * FROM invoice_items WHERE invoice_id = ?', [
    invoiceId,
  ]);
  const now = new Date().toISOString();

  db.run('BEGIN TRANSACTION');
  try {
    db.run("UPDATE invoices SET status = 'Voided' WHERE id = ?", [invoiceId]);
    for (const it of items) {
      db.run('UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ?', [
        it.quantity,
        now,
        it.product_id,
      ]);
      db.run(
        `INSERT INTO stock_movements (product_id, product_name, change_qty, reason, reference_code, performed_by, created_at)
         VALUES (?, ?, ?, 'Void Return', ?, ?, ?)`,
        [it.product_id, it.product_name, it.quantity, inv.invoice_number, actorName, now]
      );
    }
    db.run('COMMIT');
    await persistDatabase(db);
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}

// ---------- Dashboard Aggregations ----------

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const db = await getDb();
  const products = await listProducts();
  const invoices = queryAll<Invoice>(db, "SELECT * FROM invoices WHERE status = 'Paid'");

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthStr = now.toISOString().slice(0, 7);

  let totalRevenue = 0;
  let todayRevenue = 0;
  let monthRevenue = 0;
  let totalCostSold = 0;
  let todayInvoices = 0;

  for (const inv of invoices) {
    totalRevenue += inv.total_amount;
    totalCostSold += inv.total_cost;
    const invDate = inv.created_at.slice(0, 10);
    if (invDate === todayStr) {
      todayRevenue += inv.total_amount;
      todayInvoices += 1;
    }
    if (inv.created_at.slice(0, 7) === monthStr) {
      monthRevenue += inv.total_amount;
    }
  }

  let totalStockUnits = 0;
  let inventoryCostValue = 0;
  let inventoryRetailValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const categoryMap = new Map<string, {units: number; retail_value: number}>();

  for (const p of products) {
    totalStockUnits += p.stock_qty;
    inventoryCostValue += p.cost_price * p.stock_qty;
    inventoryRetailValue += p.selling_price * p.stock_qty;
    if (p.stock_qty <= 0) outOfStockCount += 1;
    else if (p.stock_qty <= p.low_stock_threshold) lowStockCount += 1;

    const catEntry = categoryMap.get(p.category) ?? {units: 0, retail_value: 0};
    catEntry.units += p.stock_qty;
    catEntry.retail_value += p.selling_price * p.stock_qty;
    categoryMap.set(p.category, catEntry);
  }

  // Last 7 days series
  const dailySeries: DashboardMetrics['dailySeries'] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const isoDate = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, {weekday: 'short'});
    let rev = 0;
    let cost = 0;
    let cnt = 0;
    for (const inv of invoices) {
      if (inv.created_at.slice(0, 10) === isoDate) {
        rev += inv.total_amount;
        cost += inv.total_cost;
        cnt += 1;
      }
    }
    dailySeries.push({
      date: isoDate,
      label,
      revenue: Number(rev.toFixed(2)),
      profit: Number((rev - cost).toFixed(2)),
      invoices: cnt,
    });
  }

  const topProducts = queryAll<{
    product_id: number;
    product_name: string;
    sku: string;
    units_sold: number;
    revenue: number;
  }>(
    db,
    `SELECT ii.product_id, ii.product_name, ii.sku,
            SUM(ii.quantity) AS units_sold,
            SUM(ii.line_total) AS revenue
     FROM invoice_items ii
     JOIN invoices i ON i.id = ii.invoice_id
     WHERE i.status = 'Paid'
     GROUP BY ii.product_id, ii.product_name, ii.sku
     ORDER BY units_sold DESC, revenue DESC
     LIMIT 5`
  );

  const categoryBreakdown = Array.from(categoryMap.entries())
    .map(([category, vals]) => ({
      category,
      units: vals.units,
      retail_value: Number(vals.retail_value.toFixed(2)),
    }))
    .sort((a, b) => b.retail_value - a.retail_value);

  return {
    totalRevenue: Number(totalRevenue.toFixed(2)),
    todayRevenue: Number(todayRevenue.toFixed(2)),
    monthRevenue: Number(monthRevenue.toFixed(2)),
    totalProfit: Number((totalRevenue - totalCostSold).toFixed(2)),
    totalInvoices: invoices.length,
    todayInvoices,
    totalProducts: products.length,
    totalStockUnits,
    inventoryCostValue: Number(inventoryCostValue.toFixed(2)),
    inventoryRetailValue: Number(inventoryRetailValue.toFixed(2)),
    lowStockCount,
    outOfStockCount,
    dailySeries,
    topProducts,
    categoryBreakdown,
  };
}

// ---------- Starter Seed Data (Optional on First Setup or Backup Panel) ----------

export async function seedStarterStoreData(actorName: string): Promise<void> {
  const db = await getDb();
  const existingCount = queryOne<{cnt: number}>(db, 'SELECT COUNT(*) AS cnt FROM products');
  if (Number(existingCount?.cnt ?? 0) > 0) return;

  const starterProducts: ProductInput[] = [
    {
      sku: 'TM-SCR-IP14P',
      name: 'iPhone 14 Pro OLED ডিসপ্লে অ্যাসেম্বলি',
      category: 'Displays & Screens',
      brand_model: 'Apple iPhone 14 Pro',
      cost_price: 11500,
      selling_price: 15500,
      stock_qty: 14,
      low_stock_threshold: 4,
      supplier: 'ঢাকা গোল্ডেন মোবাইল পার্টস',
      notes: '120Hz ProMotion অরিজিনাল গ্রেড রিপ্লেসমেন্ট স্ক্রিন',
    },
    {
      sku: 'TM-SCR-S23U',
      name: 'Galaxy S23 Ultra সার্ভিস প্যাক AMOLED',
      category: 'Displays & Screens',
      brand_model: 'Samsung S23 Ultra',
      cost_price: 16500,
      selling_price: 21500,
      stock_qty: 6,
      low_stock_threshold: 3,
      supplier: 'অ্যাপেক্স মোবাইল স্পেয়ার্স ঢাকা',
      notes: 'ফ্রেম ও ফ্যাক্টরি অ্যাডহেসিভসহ',
    },
    {
      sku: 'TM-BAT-IP13',
      name: 'iPhone 13 জিরো-সাইকেল অরিজিনাল ব্যাটারি',
      category: 'Batteries & Power',
      brand_model: 'Apple iPhone 13',
      cost_price: 1600,
      selling_price: 2850,
      stock_qty: 28,
      low_stock_threshold: 8,
      supplier: 'ভোল্টসেল বাংলাদেশ',
      notes: '3240mAh TI চিপ প্রোটেক্টেড সেল',
    },
    {
      sku: 'TM-BAT-A54',
      name: 'Samsung Galaxy A54 5000mAh OEM ব্যাটারি',
      category: 'Batteries & Power',
      brand_model: 'Samsung A54 5G',
      cost_price: 1250,
      selling_price: 2200,
      stock_qty: 4,
      low_stock_threshold: 5,
      supplier: 'ভোল্টসেল বাংলাদেশ',
      notes: 'লো স্টক অ্যালার্ট টেস্ট আইটেম',
    },
    {
      sku: 'TM-FLX-USBC',
      name: 'ইউনিভার্সাল Type-C চার্জিং সাব-বোর্ড কিট',
      category: 'Charging & Flex Cables',
      brand_model: 'Redmi / Samsung / Vivo',
      cost_price: 380,
      selling_price: 850,
      stock_qty: 42,
      low_stock_threshold: 10,
      supplier: 'গুলিস্তান মাইক্রোটেক সাপ্লাই',
      notes: 'ফাস্ট-চার্জ IC সংযুক্ত',
    },
    {
      sku: 'TM-IC-PM8350',
      name: 'PM8350B পাওয়ার ম্যানেজমেন্ট IC চিপ',
      category: 'IC & Motherboard Parts',
      brand_model: 'Qualcomm Snapdragon',
      cost_price: 650,
      selling_price: 1450,
      stock_qty: 19,
      low_stock_threshold: 5,
      supplier: 'BGA মাস্টার ঢাকা',
      notes: 'রিবলড ও ময়েশ্চার সিলড',
    },
    {
      sku: 'TM-TL-HOTAIR',
      name: 'ডিজিটাল 858D SMD হট এয়ার রিওয়ার্ক স্টেশন',
      category: 'Repair Tools & Equipment',
      brand_model: 'Lab Bench Series',
      cost_price: 4800,
      selling_price: 7500,
      stock_qty: 7,
      low_stock_threshold: 2,
      supplier: 'প্রোল্যাব ইনস্ট্রুমেন্টস বিডি',
      notes: '100°C-480°C ব্রাশলেস ফ্যান ও ৩টি নজলসহ',
    },
    {
      sku: 'TM-TL-SCOPE',
      name: 'ট্রাইনোকুলার স্টেরিও PCB মাইক্রোস্কোপ',
      category: 'Repair Tools & Equipment',
      brand_model: '7X-45X Simul-Focal',
      cost_price: 18500,
      selling_price: 25500,
      stock_qty: 3,
      low_stock_threshold: 2,
      supplier: 'প্রোল্যাব ইনস্ট্রুমেন্টস বিডি',
      notes: 'LED রিং লাইট ও পিলার স্ট্যান্ডসহ',
    },
    {
      sku: 'TM-TRN-L2',
      name: 'মাইক্রো-সোল্ডারিং ও চিপ-লেভেল ট্রেনিং কিট',
      category: 'Training Kits & Manuals',
      brand_model: 'লেভেল-২ স্টুডেন্ট প্যাক',
      cost_price: 3800,
      selling_price: 7200,
      stock_qty: 15,
      low_stock_threshold: 4,
      supplier: 'ট্রাস্ট একাডেমি প্রেস',
      notes: 'প্র্যাকটিস PCB, ফ্লাক্স, জাম্পার তার ও গাইড',
    },
    {
      sku: 'TM-TRN-DIAG',
      name: 'স্মার্টফোন স্কিম্যাটিক ও ফল্ট ডায়াগনোসিস বই',
      category: 'Training Kits & Manuals',
      brand_model: '২০২৬ সংস্করণ',
      cost_price: 650,
      selling_price: 1400,
      stock_qty: 22,
      low_stock_threshold: 5,
      supplier: 'ট্রাস্ট একাডেমি প্রেস',
      notes: 'পাওয়ার রেইল ও মাল্টিমিটার গাইড',
    },
    {
      sku: 'TM-ACC-GLS',
      name: '9H সিরামিক ম্যাট টেম্পার্ড গ্লাস (১০ পিস)',
      category: 'Accessories & Protection',
      brand_model: 'মাল্টি-মডেল প্যাক',
      cost_price: 600,
      selling_price: 1500,
      stock_qty: 0,
      low_stock_threshold: 5,
      supplier: 'ক্লিয়ারশিল্ড বিডি',
      notes: 'স্টক শেষ সতর্কতা টেস্ট আইটেম',
    },
    {
      sku: 'TM-ACC-GAN65',
      name: '65W GaN ডুয়াল-পোর্ট PD ফাস্ট চার্জার',
      category: 'Accessories & Protection',
      brand_model: 'USB-C PD 3.0',
      cost_price: 1200,
      selling_price: 2450,
      stock_qty: 18,
      low_stock_threshold: 5,
      supplier: 'ভোল্টসেল বাংলাদেশ',
      notes: 'ল্যাপটপ ও স্মার্টফোন ফাস্ট চার্জিং সাপোর্ট',
    },
  ];

  for (const prod of starterProducts) {
    await createProduct(prod, actorName);
  }

  const allProducts = await listProducts();
  const findBySku = (sku: string) => allProducts.find((p) => p.sku === sku);

  const sampleInvoices = [
    {
      daysAgo: 4,
      customer_name: 'মো. তারিকুল ইসলাম',
      customer_phone: '01711-000142',
      payment_method: 'Cash',
      items: [
        {sku: 'TM-SCR-IP14P', qty: 1},
        {sku: 'TM-BAT-IP13', qty: 1},
      ],
      discount: 0,
    },
    {
      daysAgo: 2,
      customer_name: 'নাদিয়া রহমান (ট্রেনিং ব্যাচ ০৮)',
      customer_phone: '01819-000188',
      payment_method: 'bKash',
      items: [
        {sku: 'TM-TRN-L2', qty: 2},
        {sku: 'TM-TRN-DIAG', qty: 2},
        {sku: 'TM-TL-HOTAIR', qty: 1},
      ],
      discount: 5,
    },
    {
      daysAgo: 1,
      customer_name: 'ইমরান মোবাইল ওয়ার্কশপ',
      customer_phone: '01912-000163',
      payment_method: 'Nagad',
      items: [
        {sku: 'TM-IC-PM8350', qty: 4},
        {sku: 'TM-FLX-USBC', qty: 6},
      ],
      discount: 0,
    },
    {
      daysAgo: 0,
      customer_name: 'সাজিব আহমেদ',
      customer_phone: '01615-000194',
      payment_method: 'bKash',
      items: [
        {sku: 'TM-SCR-S23U', qty: 1},
        {sku: 'TM-ACC-GAN65', qty: 1},
      ],
      discount: 0,
    },
  ];

  for (const sample of sampleInvoices) {
    const cart: CartItem[] = [];
    for (const ref of sample.items) {
      const prod = findBySku(ref.sku);
      if (prod && prod.stock_qty >= ref.qty) {
        cart.push({product: prod, quantity: ref.qty, unit_price: prod.selling_price});
      }
    }
    if (cart.length > 0) {
      const created = await createSaleInvoice({
        items: cart,
        customer_name: sample.customer_name,
        customer_phone: sample.customer_phone,
        payment_method: sample.payment_method,
        discount_percent: sample.discount,
        tax_percent: 0,
        amount_paid: 0,
        cashier_name: actorName,
      });

      if (sample.daysAgo > 0) {
        const backDate = new Date();
        backDate.setDate(backDate.getDate() - sample.daysAgo);
        db.run('UPDATE invoices SET created_at = ? WHERE id = ?', [
          backDate.toISOString(),
          created.id,
        ]);
      }
    }
  }
  await persistDatabase(db);
}

// ---------- SQLite & JSON Backup / Restore ----------

export async function exportSqliteBytes(): Promise<Uint8Array> {
  const db = await getDb();
  return db.export();
}

export async function restoreSqliteBytes(bytes: Uint8Array): Promise<void> {
  if (!sqlJsInstance) {
    await getDb();
  }
  if (!sqlJsInstance) throw new Error('SQLite engine not initialized.');

  // Validate header: SQLite 3 files start with "SQLite format 3\0"
  const header = new TextDecoder().decode(bytes.slice(0, 15));
  if (header !== 'SQLite format 3') {
    throw new Error('Invalid file: selected file is not a valid SQLite 3 database.');
  }

  const candidate = new sqlJsInstance.Database(bytes);
  try {
    const tables = queryAll<{name: string}>(
      candidate,
      "SELECT name FROM sqlite_master WHERE type='table'"
    ).map((r) => r.name);

    const required = ['admins', 'products', 'invoices', 'invoice_items'];
    for (const req of required) {
      if (!tables.includes(req)) {
        throw new Error(`Backup is missing required table "${req}".`);
      }
    }
    createSchema(candidate);
    dbInstance = candidate;
    await persistDatabase(candidate);
  } catch (err) {
    candidate.close();
    throw err;
  }
}

export async function exportJsonSnapshot(): Promise<string> {
  const db = await getDb();
  const snapshot = {
    app: 'TRUST MOBILE SERVICING & TRAINING CENTER',
    exported_at: new Date().toISOString(),
    format_version: 1,
    tables: {
      admins: queryAll(db, 'SELECT * FROM admins'),
      business_settings: queryAll(db, 'SELECT * FROM business_settings'),
      products: queryAll(db, 'SELECT * FROM products'),
      invoices: queryAll(db, 'SELECT * FROM invoices'),
      invoice_items: queryAll(db, 'SELECT * FROM invoice_items'),
      stock_movements: queryAll(db, 'SELECT * FROM stock_movements'),
    },
  };
  return JSON.stringify(snapshot, null, 2);
}

export async function restoreJsonSnapshot(jsonText: string): Promise<void> {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !parsed.tables) {
    throw new Error('Invalid JSON backup file structure.');
  }
  const t = parsed.tables;
  if (!Array.isArray(t.admins) || !Array.isArray(t.products) || !Array.isArray(t.invoices)) {
    throw new Error('JSON backup is missing required tables.');
  }

  const db = await getDb();
  db.run('BEGIN TRANSACTION');
  try {
    db.run('DELETE FROM invoice_items');
    db.run('DELETE FROM invoices');
    db.run('DELETE FROM stock_movements');
    db.run('DELETE FROM products');
    db.run('DELETE FROM business_settings');
    db.run('DELETE FROM admins');

    for (const a of t.admins) {
      db.run(
        `INSERT INTO admins (id, full_name, username, email, role, password_hash, salt, created_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [a.id, a.full_name, a.username, a.email, a.role, a.password_hash, a.salt, a.created_at, a.last_login_at]
      );
    }
    for (const s of t.business_settings || []) {
      db.run('INSERT INTO business_settings (key, value) VALUES (?, ?)', [s.key, s.value]);
    }
    for (const p of t.products) {
      db.run(
        `INSERT INTO products (id, sku, name, category, brand_model, cost_price, selling_price, stock_qty, low_stock_threshold, supplier, notes, updated_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id,
          p.sku,
          p.name,
          p.category,
          p.brand_model || '',
          p.cost_price,
          p.selling_price,
          p.stock_qty,
          p.low_stock_threshold,
          p.supplier || '',
          p.notes || '',
          p.updated_at,
          p.created_at,
        ]
      );
    }
    for (const inv of t.invoices) {
      db.run(
        `INSERT INTO invoices (id, invoice_number, customer_name, customer_phone, payment_method, subtotal, discount_percent, discount_amount, tax_percent, tax_amount, total_amount, total_cost, amount_paid, change_given, status, cashier_name, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          inv.id,
          inv.invoice_number,
          inv.customer_name,
          inv.customer_phone || '',
          inv.payment_method,
          inv.subtotal,
          inv.discount_percent,
          inv.discount_amount,
          inv.tax_percent,
          inv.tax_amount,
          inv.total_amount,
          inv.total_cost,
          inv.amount_paid,
          inv.change_given,
          inv.status,
          inv.cashier_name,
          inv.notes || '',
          inv.created_at,
        ]
      );
    }
    for (const ii of t.invoice_items || []) {
      db.run(
        `INSERT INTO invoice_items (id, invoice_id, product_id, sku, product_name, quantity, unit_cost, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ii.id,
          ii.invoice_id,
          ii.product_id,
          ii.sku,
          ii.product_name,
          ii.quantity,
          ii.unit_cost,
          ii.unit_price,
          ii.line_total,
        ]
      );
    }
    for (const sm of t.stock_movements || []) {
      db.run(
        `INSERT INTO stock_movements (id, product_id, product_name, change_qty, reason, reference_code, performed_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sm.id,
          sm.product_id,
          sm.product_name,
          sm.change_qty,
          sm.reason,
          sm.reference_code || '',
          sm.performed_by,
          sm.created_at,
        ]
      );
    }

    db.run('COMMIT');
    await persistDatabase(db);
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}

export async function wipeBusinessData(keepAdmins = true): Promise<void> {
  const db = await getDb();
  db.run('BEGIN TRANSACTION');
  try {
    db.run('DELETE FROM invoice_items');
    db.run('DELETE FROM invoices');
    db.run('DELETE FROM stock_movements');
    db.run('DELETE FROM products');
    if (!keepAdmins) {
      db.run('DELETE FROM admins');
    }
    db.run('COMMIT');
    await persistDatabase(db);
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}
