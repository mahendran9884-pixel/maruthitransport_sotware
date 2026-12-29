const asyncRouter = require('../asyncRouter');
const { db, syncVehicleDriverAssignment } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

// GET /api/vehicles
router.get('/', async (req, res) => {
  const rows = await db
    .prepare(
      `SELECT v.*,
              d.name AS driver_name,
              d.phone AS driver_phone,
              (SELECT COUNT(*) FROM orders o WHERE o.vehicle_id = v.id) AS orders_count,
              (SELECT COALESCE(SUM(e.amount), 0) FROM expenses e WHERE e.vehicle_id = v.id) AS total_expenses
       FROM vehicles v
       LEFT JOIN drivers d ON d.id = v.driver_id
       ORDER BY v.id DESC`
    )
    .all();
  res.json(rows);
});

// POST /api/vehicles
router.post('/', async (req, res) => {
  const {
    vehicle_no,
    vehicle_model,
    fitness_expiry,
    pollution_expiry,
    tax_expiry,
    insurance_expiry,
    permit_expiry,
    driver_id,
  } = req.body || {};

  if (!vehicle_no || !String(vehicle_no).trim()) {
    return res.status(400).json({ error: 'Vehicle number is required.' });
  }

  const normalizedNo = String(vehicle_no).trim().toUpperCase();
  const exists = await db.prepare('SELECT id FROM vehicles WHERE vehicle_no = ?').get(normalizedNo);
  if (exists) {
    return res.status(409).json({ error: 'A vehicle with this number already exists.' });
  }

  const result = await db
    .prepare(
      `INSERT INTO vehicles (
        vehicle_no, vehicle_model, fitness_expiry, pollution_expiry,
        tax_expiry, insurance_expiry, permit_expiry, driver_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`
    )
    .run(
      normalizedNo,
      String(vehicle_model || '').trim(),
      fitness_expiry || '',
      pollution_expiry || '',
      tax_expiry || '',
      insurance_expiry || '',
      permit_expiry || ''
    );

  const vehicleId = result.lastInsertRowid;
  if (driver_id) {
    await syncVehicleDriverAssignment({ vehicleId, driverId: Number(driver_id) });
  }

  const created = await db
    .prepare(
      `SELECT v.*, d.name AS driver_name, d.phone AS driver_phone
       FROM vehicles v LEFT JOIN drivers d ON d.id = v.driver_id WHERE v.id = ?`
    )
    .get(vehicleId);
  res.status(201).json(created);
});

// PUT /api/vehicles/:id
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Vehicle not found.' });

  const {
    vehicle_no,
    vehicle_model,
    fitness_expiry,
    pollution_expiry,
    tax_expiry,
    insurance_expiry,
    permit_expiry,
    driver_id,
  } = req.body || {};

  const normalizedNo =
    vehicle_no !== undefined ? String(vehicle_no).trim().toUpperCase() : existing.vehicle_no;
  const dup = await db
    .prepare('SELECT id FROM vehicles WHERE vehicle_no = ? AND id != ?')
    .get(normalizedNo, id);
  if (dup) {
    return res.status(409).json({ error: 'Another vehicle already uses this vehicle number.' });
  }

  await db.prepare(
    `UPDATE vehicles
     SET vehicle_no = ?, vehicle_model = ?, fitness_expiry = ?, pollution_expiry = ?,
         tax_expiry = ?, insurance_expiry = ?, permit_expiry = ?
     WHERE id = ?`
  ).run(
    normalizedNo,
    vehicle_model !== undefined ? String(vehicle_model).trim() : existing.vehicle_model,
    fitness_expiry !== undefined ? fitness_expiry : existing.fitness_expiry,
    pollution_expiry !== undefined ? pollution_expiry : existing.pollution_expiry,
    tax_expiry !== undefined ? tax_expiry : existing.tax_expiry,
    insurance_expiry !== undefined ? insurance_expiry : existing.insurance_expiry,
    permit_expiry !== undefined ? permit_expiry : existing.permit_expiry,
    id
  );

  // Sync vehicle_no on orders/expenses for consistency
  if (normalizedNo !== existing.vehicle_no) {
    await db.prepare('UPDATE orders SET vehicle_no = ? WHERE vehicle_id = ?').run(normalizedNo, id);
    await db.prepare('UPDATE expenses SET vehicle_no = ? WHERE vehicle_id = ?').run(normalizedNo, id);
  }

  if (driver_id !== undefined) {
    await syncVehicleDriverAssignment({ vehicleId: id, driverId: driver_id ? Number(driver_id) : null });
  }

  const updated = await db
    .prepare(
      `SELECT v.*, d.name AS driver_name, d.phone AS driver_phone
       FROM vehicles v LEFT JOIN drivers d ON d.id = v.driver_id WHERE v.id = ?`
    )
    .get(id);
  res.json(updated);
});

// DELETE /api/vehicles/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  await db.prepare('UPDATE drivers SET vehicle_id = NULL WHERE vehicle_id = ?').run(id);
  const info = await db.prepare('DELETE FROM vehicles WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Vehicle not found.' });
  res.json({ ok: true });
});

module.exports = router;
