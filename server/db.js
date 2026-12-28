const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'maruthi_transport.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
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
}

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function setSetting(key, value) {
  db.prepare(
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

function nextOrderCode() {
  const rows = db.prepare("SELECT order_code FROM orders WHERE order_code LIKE 'MT-%'").all();
  let maxNum = 1000;
  for (const r of rows) {
    const num = parseInt(String(r.order_code).replace('MT-', ''), 10);
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }
  return `MT-${maxNum + 1}`;
}

function syncVehicleDriverAssignment({ vehicleId, driverId }) {
  const vId = vehicleId ? Number(vehicleId) : null;
  const dId = driverId ? Number(driverId) : null;

  if (vId) {
    const prevVehicle = db.prepare('SELECT driver_id FROM vehicles WHERE id = ?').get(vId);
    if (prevVehicle && prevVehicle.driver_id && prevVehicle.driver_id !== dId) {
      db.prepare('UPDATE drivers SET vehicle_id = NULL WHERE id = ? AND vehicle_id = ?').run(
        prevVehicle.driver_id,
        vId
      );
    }
    if (dId) {
      db.prepare('UPDATE vehicles SET driver_id = NULL WHERE driver_id = ? AND id != ?').run(
        dId,
        vId
      );
      db.prepare('UPDATE vehicles SET driver_id = ? WHERE id = ?').run(dId, vId);
      db.prepare('UPDATE drivers SET vehicle_id = ? WHERE id = ?').run(vId, dId);
    } else {
      db.prepare('UPDATE vehicles SET driver_id = NULL WHERE id = ?').run(vId);
    }
  } else if (dId) {
    db.prepare('UPDATE vehicles SET driver_id = NULL WHERE driver_id = ?').run(dId);
    db.prepare('UPDATE drivers SET vehicle_id = NULL WHERE id = ?').run(dId);
  }
}

initSchema();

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
};
