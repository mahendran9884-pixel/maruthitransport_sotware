const asyncRouter = require('../asyncRouter');
const { db, todayISO } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

// GET /api/expenses
router.get('/', async (req, res) => {
  const { type, vehicle_id, driver_id, q } = req.query;
  let rows = await db.prepare('SELECT * FROM expenses ORDER BY expense_date DESC, id DESC').all();

  if (type && type !== 'All') {
    rows = rows.filter((r) => r.expense_type.toLowerCase() === String(type).toLowerCase());
  }
  if (vehicle_id && vehicle_id !== 'All') {
    rows = rows.filter((r) => String(r.vehicle_id) === String(vehicle_id));
  }
  if (driver_id && driver_id !== 'All') {
    rows = rows.filter((r) => String(r.driver_id) === String(driver_id));
  }
  if (q && String(q).trim()) {
    const needle = String(q).trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.expense_type.toLowerCase().includes(needle) ||
        r.vehicle_no.toLowerCase().includes(needle) ||
        r.driver_name.toLowerCase().includes(needle) ||
        r.notes.toLowerCase().includes(needle)
    );
  }

  const byTypeMap = {};
  let total = 0;
  for (const r of rows) {
    const amt = Number(r.amount || 0);
    total += amt;
    byTypeMap[r.expense_type] = (byTypeMap[r.expense_type] || 0) + amt;
  }

  const byType = Object.entries(byTypeMap).map(([expense_type, amount]) => ({
    expense_type,
    amount,
  }));

  res.json({ rows, total, byType });
});

// POST /api/expenses
router.post('/', async (req, res) => {
  const { expense_type, amount, expense_date, vehicle_id, driver_id, notes } = req.body || {};
  if (!expense_type || !String(expense_type).trim()) {
    return res.status(400).json({ error: 'Expense type is required.' });
  }
  const amt = Number(amount);
  if (!amt || amt <= 0) {
    return res.status(400).json({ error: 'Expense amount must be greater than 0.' });
  }

  let vId = vehicle_id ? Number(vehicle_id) : null;
  let vehicleNo = '';
  let dId = driver_id ? Number(driver_id) : null;
  let driverName = '';

  if (vId) {
    const v = await db.prepare('SELECT id, vehicle_no, driver_id FROM vehicles WHERE id = ?').get(vId);
    if (v) {
      vehicleNo = v.vehicle_no;
      if (!dId && v.driver_id) dId = v.driver_id;
    } else {
      vId = null;
    }
  }
  if (dId) {
    const d = await db.prepare('SELECT id, name FROM drivers WHERE id = ?').get(dId);
    if (d) driverName = d.name;
    else dId = null;
  }

  const result = await db
    .prepare(
      `INSERT INTO expenses (expense_type, amount, expense_date, vehicle_id, vehicle_no, driver_id, driver_name, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(expense_type).trim(),
      amt,
      expense_date || todayISO(),
      vId,
      vehicleNo,
      dId,
      driverName,
      String(notes || '').trim()
    );

  const created = await db.prepare('SELECT * FROM expenses WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

// PUT /api/expenses/:id
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Expense not found.' });

  const { expense_type, amount, expense_date, vehicle_id, driver_id, notes } = req.body || {};

  let vId = existing.vehicle_id;
  let vehicleNo = existing.vehicle_no;
  let dId = existing.driver_id;
  let driverName = existing.driver_name;

  if (vehicle_id !== undefined) {
    vId = vehicle_id ? Number(vehicle_id) : null;
    vehicleNo = '';
    if (vId) {
      const v = await db.prepare('SELECT id, vehicle_no FROM vehicles WHERE id = ?').get(vId);
      if (v) vehicleNo = v.vehicle_no;
      else vId = null;
    }
  }
  if (driver_id !== undefined) {
    dId = driver_id ? Number(driver_id) : null;
    driverName = '';
    if (dId) {
      const d = await db.prepare('SELECT id, name FROM drivers WHERE id = ?').get(dId);
      if (d) driverName = d.name;
      else dId = null;
    }
  }

  await db.prepare(
    `UPDATE expenses
     SET expense_type = ?, amount = ?, expense_date = ?, vehicle_id = ?, vehicle_no = ?,
         driver_id = ?, driver_name = ?, notes = ?
     WHERE id = ?`
  ).run(
    expense_type !== undefined ? String(expense_type).trim() : existing.expense_type,
    amount !== undefined ? Number(amount) || 0 : existing.amount,
    expense_date || existing.expense_date,
    vId,
    vehicleNo,
    dId,
    driverName,
    notes !== undefined ? String(notes).trim() : existing.notes,
    id
  );

  const updated = await db.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
  res.json(updated);
});

// DELETE /api/expenses/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const info = await db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Expense not found.' });
  res.json({ ok: true });
});

module.exports = router;
