const asyncRouter = require('../asyncRouter');
const { db, todayISO } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

// GET /api/clients
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const rows = await db
    .prepare(
      `SELECT c.*,
        COALESCE((SELECT SUM(p.amount_paid) FROM payments p WHERE p.client_id = c.id), 0) AS amount_paid_total,
        COALESCE((SELECT COUNT(*) FROM orders o WHERE o.client_id = c.id), 0) AS orders_count
       FROM clients c
       ORDER BY c.id DESC`
    )
    .all();

  const filtered = q
    ? rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.site.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          r.material.toLowerCase().includes(q)
      )
    : rows;

  res.json(filtered);
});

// POST /api/clients
router.post('/', async (req, res) => {
  const { name, phone, site, material, total_loads, amount_per_load, total_amount, date, notes } =
    req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Client name is required.' });
  }
  const loads = Number(total_loads) || 0;
  const perLoad = Number(amount_per_load) || 0;
  const computedTotal =
    total_amount !== undefined && total_amount !== '' && Number(total_amount) > 0
      ? Number(total_amount)
      : loads * perLoad;

  const result = await db
    .prepare(
      `INSERT INTO clients (name, phone, site, material, total_loads, amount_per_load, total_amount, date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      String(phone || '').trim(),
      String(site || '').trim(),
      String(material || '').trim(),
      loads,
      perLoad,
      computedTotal,
      date || todayISO(),
      String(notes || '').trim()
    );

  const created = await db.prepare('SELECT * FROM clients WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

// PUT /api/clients/:id
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Client not found.' });

  const { name, phone, site, material, total_loads, amount_per_load, total_amount, date, notes } =
    req.body || {};
  const loads = total_loads !== undefined ? Number(total_loads) || 0 : existing.total_loads;
  const perLoad =
    amount_per_load !== undefined ? Number(amount_per_load) || 0 : existing.amount_per_load;
  const computedTotal =
    total_amount !== undefined && total_amount !== ''
      ? Number(total_amount) || loads * perLoad
      : loads * perLoad;

  await db.prepare(
    `UPDATE clients
     SET name = ?, phone = ?, site = ?, material = ?, total_loads = ?,
         amount_per_load = ?, total_amount = ?, date = ?, notes = ?
     WHERE id = ?`
  ).run(
    name !== undefined ? String(name).trim() : existing.name,
    phone !== undefined ? String(phone).trim() : existing.phone,
    site !== undefined ? String(site).trim() : existing.site,
    material !== undefined ? String(material).trim() : existing.material,
    loads,
    perLoad,
    computedTotal,
    date || existing.date,
    notes !== undefined ? String(notes).trim() : existing.notes,
    id
  );

  const updated = await db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  res.json(updated);
});

// DELETE /api/clients/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const info = await db.prepare('DELETE FROM clients WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Client not found.' });
  res.json({ ok: true });
});

module.exports = router;
