const asyncRouter = require('../asyncRouter');
const { db, todayISO } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

function computeStatus(amountPaid, totalAmount, explicitStatus) {
  if (explicitStatus && ['Paid', 'Partial', 'Pending'].includes(explicitStatus)) {
    return explicitStatus;
  }
  if (totalAmount > 0 && amountPaid >= totalAmount) return 'Paid';
  if (amountPaid > 0) return 'Partial';
  return 'Pending';
}

// GET /api/payments
router.get('/', async (req, res) => {
  const { status, q } = req.query;
  let rows = await db
    .prepare(
      `SELECT p.*, o.order_code
       FROM payments p
       LEFT JOIN orders o ON o.id = p.order_id
       ORDER BY p.id DESC`
    )
    .all();

  if (status && status !== 'All') {
    rows = rows.filter((r) => r.payment_status === status);
  }
  if (q && String(q).trim()) {
    const needle = String(q).trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.client_name.toLowerCase().includes(needle) ||
        r.site.toLowerCase().includes(needle) ||
        r.phone.toLowerCase().includes(needle) ||
        r.payment_mode.toLowerCase().includes(needle) ||
        (r.order_code || '').toLowerCase().includes(needle)
    );
  }

  const summary = rows.reduce(
    (acc, r) => {
      acc.totalAmount += Number(r.total_amount || 0);
      acc.totalPaid += Number(r.amount_paid || 0);
      acc.totalBalance += Math.max(0, Number(r.total_amount || 0) - Number(r.amount_paid || 0));
      return acc;
    },
    { totalAmount: 0, totalPaid: 0, totalBalance: 0 }
  );

  res.json({ rows, summary });
});

// POST /api/payments
router.post('/', async (req, res) => {
  const {
    client_id,
    order_id,
    client_name,
    phone,
    site,
    payment_mode,
    payment_status,
    amount_paid,
    total_amount,
    payment_date,
    notes,
  } = req.body || {};

  let cId = client_id ? Number(client_id) : null;
  let cName = String(client_name || '').trim();
  let cPhone = String(phone || '').trim();
  let cSite = String(site || '').trim();
  let oId = order_id ? Number(order_id) : null;
  let total = Number(total_amount) || 0;

  if (oId) {
    const order = await db.prepare('SELECT * FROM orders WHERE id = ?').get(oId);
    if (order) {
      if (!cId) cId = order.client_id;
      if (!cName) cName = order.client_name;
      if (!cPhone) cPhone = order.client_phone;
      if (!cSite) cSite = order.site;
      if (!total) total = order.total_amount;
    } else {
      oId = null;
    }
  } else if (cId) {
    const client = await db.prepare('SELECT * FROM clients WHERE id = ?').get(cId);
    if (client) {
      if (!cName) cName = client.name;
      if (!cPhone) cPhone = client.phone;
      if (!cSite) cSite = client.site;
      if (!total) total = client.total_amount;
    } else {
      cId = null;
    }
  }

  if (!cName) return res.status(400).json({ error: 'Client name is required.' });

  const paid = Math.max(0, Number(amount_paid) || 0);
  const status = computeStatus(paid, total, payment_status);

  const result = await db
    .prepare(
      `INSERT INTO payments (
        client_id, order_id, client_name, phone, site, payment_mode,
        payment_status, amount_paid, total_amount, payment_date, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      cId,
      oId,
      cName,
      cPhone,
      cSite,
      String(payment_mode || 'Cash').trim(),
      status,
      paid,
      total,
      payment_date || todayISO(),
      String(notes || '').trim()
    );

  const created = await db
    .prepare(
      `SELECT p.*, o.order_code FROM payments p LEFT JOIN orders o ON o.id = p.order_id WHERE p.id = ?`
    )
    .get(result.lastInsertRowid);
  res.status(201).json(created);
});

// PUT /api/payments/:id
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Payment record not found.' });

  const {
    client_id,
    order_id,
    client_name,
    phone,
    site,
    payment_mode,
    payment_status,
    amount_paid,
    total_amount,
    payment_date,
    notes,
  } = req.body || {};

  const paid =
    amount_paid !== undefined ? Math.max(0, Number(amount_paid) || 0) : existing.amount_paid;
  const total =
    total_amount !== undefined ? Math.max(0, Number(total_amount) || 0) : existing.total_amount;
  const status = computeStatus(paid, total, payment_status);

  await db.prepare(
    `UPDATE payments
     SET client_id = ?, order_id = ?, client_name = ?, phone = ?, site = ?,
         payment_mode = ?, payment_status = ?, amount_paid = ?, total_amount = ?,
         payment_date = ?, notes = ?
     WHERE id = ?`
  ).run(
    client_id !== undefined ? (client_id ? Number(client_id) : null) : existing.client_id,
    order_id !== undefined ? (order_id ? Number(order_id) : null) : existing.order_id,
    client_name !== undefined ? String(client_name).trim() : existing.client_name,
    phone !== undefined ? String(phone).trim() : existing.phone,
    site !== undefined ? String(site).trim() : existing.site,
    payment_mode !== undefined ? String(payment_mode).trim() : existing.payment_mode,
    status,
    paid,
    total,
    payment_date || existing.payment_date,
    notes !== undefined ? String(notes).trim() : existing.notes,
    id
  );

  const updated = await db
    .prepare(
      `SELECT p.*, o.order_code FROM payments p LEFT JOIN orders o ON o.id = p.order_id WHERE p.id = ?`
    )
    .get(id);
  res.json(updated);
});

// DELETE /api/payments/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const info = await db.prepare('DELETE FROM payments WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Payment record not found.' });
  res.json({ ok: true });
});

module.exports = router;
