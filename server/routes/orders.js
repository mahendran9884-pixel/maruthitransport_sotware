const asyncRouter = require('../asyncRouter');
const { db, todayISO, nextOrderCode, getWeekBounds, withTransaction, usePostgres } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

async function resolveVehicleAndDriver(vehicle_id, driver_id) {
  let vId = vehicle_id ? Number(vehicle_id) : null;
  let dId = driver_id ? Number(driver_id) : null;
  let vehicleNo = '';
  let driverName = '';

  if (vId) {
    const v = await db.prepare('SELECT id, vehicle_no, driver_id FROM vehicles WHERE id = ?').get(vId);
    if (v) {
      vehicleNo = v.vehicle_no;
      // Core workflow: order assigned to vehicle_no automatically routes to its assigned driver
      if (!dId && v.driver_id) {
        dId = v.driver_id;
      }
    } else {
      vId = null;
    }
  }

  if (dId) {
    const d = await db.prepare('SELECT id, name, vehicle_id FROM drivers WHERE id = ?').get(dId);
    if (d) {
      driverName = d.name;
      if (!vId && d.vehicle_id) {
        const v = await db.prepare('SELECT id, vehicle_no FROM vehicles WHERE id = ?').get(d.vehicle_id);
        if (v) {
          vId = v.id;
          vehicleNo = v.vehicle_no;
        }
      }
    } else {
      dId = null;
    }
  }

  return { vId, vehicleNo, dId, driverName };
}

// GET /api/orders
router.get('/', async (req, res) => {
  const { status, q } = req.query;
  let rows = await db
    .prepare(
      `SELECT o.*,
              c.name AS linked_client_name
       FROM orders o
       LEFT JOIN clients c ON c.id = o.client_id
       ORDER BY o.id DESC`
    )
    .all();

  if (status && status !== 'All') {
    if (status === 'Not Completed') {
      rows = rows.filter((r) => r.status !== 'Completed');
    } else {
      rows = rows.filter((r) => r.status === status);
    }
  }

  if (q && String(q).trim()) {
    const needle = String(q).trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.order_code.toLowerCase().includes(needle) ||
        r.client_name.toLowerCase().includes(needle) ||
        r.site.toLowerCase().includes(needle) ||
        r.vehicle_no.toLowerCase().includes(needle) ||
        r.driver_name.toLowerCase().includes(needle) ||
        r.material.toLowerCase().includes(needle)
    );
  }

  res.json(rows);
});

// POST /api/orders
router.post('/', async (req, res) => {
  const {
    client_id,
    client_name,
    client_phone,
    site,
    address,
    order_date,
    material,
    vehicle_id,
    driver_id,
    load_count,
    amount_per_load,
    total_amount,
    notes,
  } = req.body || {};

  let cId = client_id ? Number(client_id) : null;
  let cName = String(client_name || '').trim();
  let cPhone = String(client_phone || '').trim();
  let cSite = String(site || '').trim();
  let cMat = String(material || '').trim();

  if (cId) {
    const client = await db.prepare('SELECT * FROM clients WHERE id = ?').get(cId);
    if (client) {
      if (!cName) cName = client.name;
      if (!cPhone) cPhone = client.phone;
      if (!cSite) cSite = client.site;
      if (!cMat) cMat = client.material;
    } else {
      cId = null;
    }
  }

  if (!cName) {
    return res.status(400).json({ error: 'Client name is required.' });
  }

  const loads = Math.max(1, parseInt(load_count, 10) || 1);
  const perLoad = Number(amount_per_load) || 0;
  const computedTotal =
    total_amount !== undefined && total_amount !== '' && Number(total_amount) > 0
      ? Number(total_amount)
      : loads * perLoad;

  const { vId, vehicleNo, dId, driverName } = await resolveVehicleAndDriver(vehicle_id, driver_id);
  const orderCode = await nextOrderCode();

  const result = await db
    .prepare(
      `INSERT INTO orders (
        order_code, client_id, client_name, client_phone, site, address,
        order_date, material, vehicle_id, vehicle_no, driver_id, driver_name,
        load_count, completed_loads, amount_per_load, total_amount, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'Pending', ?)`
    )
    .run(
      orderCode,
      cId,
      cName,
      cPhone,
      cSite,
      String(address || '').trim(),
      order_date || todayISO(),
      cMat,
      vId,
      vehicleNo,
      dId,
      driverName,
      loads,
      perLoad,
      computedTotal,
      String(notes || '').trim()
    );

  const created = await db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

// PUT /api/orders/:id
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  const {
    client_id,
    client_name,
    client_phone,
    site,
    address,
    order_date,
    material,
    vehicle_id,
    driver_id,
    load_count,
    amount_per_load,
    total_amount,
    status,
    notes,
  } = req.body || {};

  const loads =
    load_count !== undefined ? Math.max(1, parseInt(load_count, 10) || 1) : existing.load_count;
  const perLoad =
    amount_per_load !== undefined ? Number(amount_per_load) || 0 : existing.amount_per_load;
  const computedTotal =
    total_amount !== undefined && total_amount !== ''
      ? Number(total_amount) || loads * perLoad
      : loads * perLoad;

  let vId = existing.vehicle_id;
  let vehicleNo = existing.vehicle_no;
  let dId = existing.driver_id;
  let driverName = existing.driver_name;

  if (vehicle_id !== undefined || driver_id !== undefined) {
    const resolved = await resolveVehicleAndDriver(
      vehicle_id !== undefined ? vehicle_id : existing.vehicle_id,
      driver_id !== undefined ? driver_id : vehicle_id !== existing.vehicle_id ? null : existing.driver_id
    );
    vId = resolved.vId;
    vehicleNo = resolved.vehicleNo;
    dId = resolved.dId;
    driverName = resolved.driverName;
  }

  let nextStatus = status || existing.status;
  let completedLoads = existing.completed_loads;
  if (completedLoads > loads) completedLoads = loads;
  if (nextStatus === 'Completed' && completedLoads < loads) {
    // Do not fabricate load completions silently unless explicitly requested
  } else if (completedLoads >= loads) {
    nextStatus = 'Completed';
  }

  await db.prepare(
    `UPDATE orders
     SET client_id = ?, client_name = ?, client_phone = ?, site = ?, address = ?,
         order_date = ?, material = ?, vehicle_id = ?, vehicle_no = ?,
         driver_id = ?, driver_name = ?, load_count = ?, completed_loads = ?,
         amount_per_load = ?, total_amount = ?, status = ?, notes = ?
     WHERE id = ?`
  ).run(
    client_id !== undefined ? (client_id ? Number(client_id) : null) : existing.client_id,
    client_name !== undefined ? String(client_name).trim() : existing.client_name,
    client_phone !== undefined ? String(client_phone).trim() : existing.client_phone,
    site !== undefined ? String(site).trim() : existing.site,
    address !== undefined ? String(address).trim() : existing.address,
    order_date || existing.order_date,
    material !== undefined ? String(material).trim() : existing.material,
    vId,
    vehicleNo,
    dId,
    driverName,
    loads,
    completedLoads,
    perLoad,
    computedTotal,
    nextStatus,
    notes !== undefined ? String(notes).trim() : existing.notes,
    id
  );

  const updated = await db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json(updated);
});

// POST /api/orders/:id/complete-load (admin override to log 1 completed load = ₹500)
router.post('/:id/complete-load', async (req, res) => {
  const id = Number(req.params.id);
  const { weekStart } = getWeekBounds(new Date());
  const outcome = await withTransaction(async (tx) => {
    const order = await tx.prepare(`SELECT * FROM orders WHERE id = ?${usePostgres ? ' FOR UPDATE' : ''}`).get(id);
    if (!order) return { status: 404, error: 'Order not found.' };
    if (order.completed_loads >= order.load_count) {
      return { status: 400, error: 'All loads for this order are already completed.' };
    }

    const nextLoadNum = order.completed_loads + 1;
    const newStatus = nextLoadNum >= order.load_count ? 'Completed' : 'In Progress';
    await tx.prepare('UPDATE orders SET completed_loads = ?, status = ? WHERE id = ?').run(
      nextLoadNum,
      newStatus,
      id
    );
    await tx.prepare(
      `INSERT INTO load_completions (
        order_id, order_code, driver_id, driver_name, vehicle_no, client_name,
        site, material, load_number, salary_amount, week_start
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 500, ?)`
    ).run(
      order.id,
      order.order_code,
      order.driver_id,
      order.driver_name,
      order.vehicle_no,
      order.client_name,
      order.site,
      order.material,
      nextLoadNum,
      weekStart
    );

    return {
      order: await tx.prepare('SELECT * FROM orders WHERE id = ?').get(id),
      salaryAdded: 500,
    };
  });
  if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
  res.json(outcome);
});

// DELETE /api/orders/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const info = await db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Order not found.' });
  res.json({ ok: true });
});

module.exports = router;
