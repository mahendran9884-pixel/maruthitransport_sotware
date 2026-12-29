const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { toPostgresSql } = require('./sqlDialect');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = process.env.SQLITE_DB_PATH || path.join(DATA_DIR, 'maruthi_transport.db');
if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  throw new Error('Production requires DATABASE_URL for the Supabase Postgres database.');
}
const usePostgres = Boolean(process.env.DATABASE_URL);

let db;
let pool;

function createPostgresDb(queryable) {
  return {
    prepare(sql) {
      const query = toPostgresSql(sql);
      return {
        async all(...params) {
          const result = await queryable.query(query, params);
          return result.rows;
        },
        async get(...params) {
          const result = await queryable.query(query, params);
          return result.rows[0];
        },
        async run(...params) {
          const insertTable = query.match(/^\s*INSERT\s+INTO\s+([a-z_]+)/i)?.[1];
          const hasId = insertTable && !['sessions', 'settings'].includes(insertTable.toLowerCase());
          const statement = hasId && !/\bRETURNING\b/i.test(query)
            ? `${query.trim().replace(/;$/, '')} RETURNING id`
            : query;
          const result = await queryable.query(statement, params);
          return {
            changes: result.rowCount,
            lastInsertRowid: result.rows[0]?.id,
          };
        },
      };
    },
  };
}

if (usePostgres) {
  const { Pool } = require('pg');
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
  });

  db = createPostgresDb(pool);
} else {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
}

async function withTransaction(callback) {
  if (!usePostgres) return callback(db);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(createPostgresDb(client));
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function initSchema() {
  if (usePostgres) {
    const requiredTables = [
      'users', 'sessions', 'request_audit_logs', 'password_resets', 'email_outbox',
      'settings', 'drivers', 'vehicles', 'clients', 'orders', 'load_completions',
      'payments', 'expenses', 'driver_salary_payouts',
    ];
    return pool
      .query(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1)",
        [requiredTables]
      )
      .then((result) => {
        const present = new Set(result.rows.map((row) => row.tablename));
        const missing = requiredTables.filter((table) => !present.has(table));
        if (missing.length) {
          throw new Error(`Supabase database schema is incomplete (${missing.join(', ')}). Apply server/migrations/001_initial_schema.sql in the Supabase SQL Editor.`);
        }
      });
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'driver')),
      name TEXT NOT NULL,
      driver_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS request_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      occurred_at TEXT NOT NULL DEFAULT (datetime('now')),
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      status INTEGER NOT NULL,
      user_id INTEGER,
      client_ip TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_request_audit_logs_time ON request_audit_logs(occurred_at);

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS email_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      to_email TEXT NOT NULL,
      username TEXT,
      subject TEXT NOT NULL,
      html TEXT NOT NULL,
      reset_url TEXT,
      delivery_mode TEXT NOT NULL DEFAULT 'outbox',
      status TEXT NOT NULL DEFAULT 'saved',
      error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      license_no TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      vehicle_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_no TEXT NOT NULL UNIQUE COLLATE NOCASE,
      vehicle_model TEXT NOT NULL DEFAULT '',
      fitness_expiry TEXT DEFAULT '',
      pollution_expiry TEXT DEFAULT '',
      tax_expiry TEXT DEFAULT '',
      insurance_expiry TEXT DEFAULT '',
      permit_expiry TEXT DEFAULT '',
      driver_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      site TEXT NOT NULL DEFAULT '',
      material TEXT NOT NULL DEFAULT '',
      total_loads REAL NOT NULL DEFAULT 0,
      amount_per_load REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      date TEXT NOT NULL DEFAULT (date('now', 'localtime')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      client_id INTEGER,
      client_name TEXT NOT NULL,
      client_phone TEXT NOT NULL DEFAULT '',
      site TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      order_date TEXT NOT NULL DEFAULT (date('now', 'localtime')),
      material TEXT NOT NULL DEFAULT '',
      vehicle_id INTEGER,
      vehicle_no TEXT NOT NULL DEFAULT '',
      driver_id INTEGER,
      driver_name TEXT NOT NULL DEFAULT '',
      load_count INTEGER NOT NULL DEFAULT 1,
      completed_loads INTEGER NOT NULL DEFAULT 0,
      amount_per_load REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Pending',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL,
      FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS load_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      order_code TEXT NOT NULL,
      driver_id INTEGER,
      driver_name TEXT NOT NULL DEFAULT '',
      vehicle_no TEXT NOT NULL DEFAULT '',
      client_name TEXT NOT NULL DEFAULT '',
      site TEXT NOT NULL DEFAULT '',
      material TEXT NOT NULL DEFAULT '',
      load_number INTEGER NOT NULL,
      salary_amount REAL NOT NULL DEFAULT 500,
      completed_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      week_start TEXT NOT NULL,
      salary_paid INTEGER NOT NULL DEFAULT 0,
      paid_at TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER,
      order_id INTEGER,
      client_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      site TEXT NOT NULL DEFAULT '',
      payment_mode TEXT NOT NULL DEFAULT 'Cash',
      payment_status TEXT NOT NULL DEFAULT 'Pending',
      amount_paid REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      payment_date TEXT NOT NULL DEFAULT (date('now', 'localtime')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_type TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      expense_date TEXT NOT NULL DEFAULT (date('now', 'localtime')),
      vehicle_id INTEGER,
      vehicle_no TEXT NOT NULL DEFAULT '',
      driver_id INTEGER,
      driver_name TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL,
      FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS driver_salary_payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      driver_id INTEGER NOT NULL,
      week_start TEXT NOT NULL,
      week_end TEXT NOT NULL,
      loads_count INTEGER NOT NULL DEFAULT 0,
      amount_per_load REAL NOT NULL DEFAULT 500,
      total_amount REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Pending',
      payment_mode TEXT NOT NULL DEFAULT 'Cash',
      paid_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(driver_id, week_start),
      FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_orders_driver ON orders(driver_id);
    CREATE INDEX IF NOT EXISTS idx_orders_vehicle ON orders(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_completions_driver_week ON load_completions(driver_id, week_start);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
    CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
  `);
  return Promise.resolve();
}

async function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  const setting = await row;
  return setting ? setting.value : fallback;
}

async function setSetting(key, value) {
  await db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value ?? ''));
}

function getWeekBounds(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return getWeekBounds(new Date());
  const local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = local.getDay(); // 0=Sun, 1=Mon...
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(local);
  mon.setDate(local.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (dt) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const da = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${da}`;
  };
  return { weekStart: fmt(mon), weekEnd: fmt(sun) };
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

async function nextOrderCode() {
  if (usePostgres) {
    const result = await pool.query("SELECT 'MT-' || nextval('order_code_seq')::text AS order_code");
    return result.rows[0].order_code;
  }
  const rows = await db.prepare("SELECT order_code FROM orders WHERE order_code LIKE 'MT-%'").all();
  let maxNum = 1000;
  for (const r of rows) {
    const num = parseInt(String(r.order_code).replace('MT-', ''), 10);
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }
  return `MT-${maxNum + 1}`;
}

async function syncVehicleDriverAssignment({ vehicleId, driverId }) {
  const vId = vehicleId ? Number(vehicleId) : null;
  const dId = driverId ? Number(driverId) : null;

  if (vId) {
    const prevVehicle = await db.prepare('SELECT driver_id FROM vehicles WHERE id = ?').get(vId);
    if (prevVehicle && prevVehicle.driver_id && prevVehicle.driver_id !== dId) {
      await db.prepare('UPDATE drivers SET vehicle_id = NULL WHERE id = ? AND vehicle_id = ?').run(
        prevVehicle.driver_id,
        vId
      );
    }
    if (dId) {
      await db.prepare('UPDATE vehicles SET driver_id = NULL WHERE driver_id = ? AND id != ?').run(
        dId,
        vId
      );
      await db.prepare('UPDATE vehicles SET driver_id = ? WHERE id = ?').run(dId, vId);
      await db.prepare('UPDATE drivers SET vehicle_id = ? WHERE id = ?').run(vId, dId);
    } else {
      await db.prepare('UPDATE vehicles SET driver_id = NULL WHERE id = ?').run(vId);
    }
  } else if (dId) {
    await db.prepare('UPDATE vehicles SET driver_id = NULL WHERE driver_id = ?').run(dId);
    await db.prepare('UPDATE drivers SET vehicle_id = NULL WHERE id = ?').run(dId);
  }
}

if (!usePostgres) initSchema();

module.exports = {
  db,
  DB_PATH,
  initSchema,
  getSetting,
  setSetting,
  getWeekBounds,
  todayISO,
  nextOrderCode,
  syncVehicleDriverAssignment,
  usePostgres,
  withTransaction,
};
