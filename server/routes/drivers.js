const asyncRouter = require('../asyncRouter');
const { db, syncVehicleDriverAssignment } = require('../db');
const { hashPassword, requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

// GET /api/drivers
router.get('/', async (req, res) => {
  const rows = await db
    .prepare(
      `SELECT d.*,
              v.vehicle_no,
              v.vehicle_model,
              u.username,
              u.email,
              u.id AS user_id,
              COALESCE((SELECT COUNT(*) FROM load_completions lc WHERE lc.driver_id = d.id), 0) AS total_loads_completed,
              COALESCE((SELECT SUM(lc.salary_amount) FROM load_completions lc WHERE lc.driver_id = d.id), 0) AS total_salary_earned,
              COALESCE((SELECT SUM(lc.salary_amount) FROM load_completions lc WHERE lc.driver_id = d.id AND lc.salary_paid = 0), 0) AS unpaid_salary
       FROM drivers d
       LEFT JOIN vehicles v ON v.id = d.vehicle_id
       LEFT JOIN users u ON u.driver_id = d.id
       ORDER BY d.id DESC`
    )
    .all();
  res.json(rows);
});

// POST /api/drivers
router.post('/', async (req, res) => {
  const { name, license_no, phone, address, vehicle_id, username, email, password } =
    req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Driver name is required.' });
  }

  // Optional login account validation
  const cleanUsername = String(username || '').trim();
  const cleanEmail = String(email || '').trim();
  if (cleanUsername || cleanEmail) {
    if (!cleanUsername || !cleanEmail || !password) {
      return res.status(400).json({
        error: 'To create a driver login, provide username, email, and password.',
      });
    }
    if (String(password).length < 12) {
      return res.status(400).json({ error: 'Driver password must be at least 12 characters.' });
    }
    const dupUser = await db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(cleanUsername, cleanEmail);
    if (dupUser) {
      return res.status(409).json({ error: 'Username or email is already taken.' });
    }
  }

  const result = await db
    .prepare(
      `INSERT INTO drivers (name, license_no, phone, address, vehicle_id)
       VALUES (?, ?, ?, ?, NULL)`
    )
    .run(
      String(name).trim(),
      String(license_no || '').trim(),
      String(phone || '').trim(),
      String(address || '').trim()
    );

  const driverId = result.lastInsertRowid;

  if (cleanUsername && cleanEmail && password) {
    await db.prepare(
      `INSERT INTO users (username, email, password_hash, role, name, driver_id)
       VALUES (?, ?, ?, 'driver', ?, ?)`
    ).run(cleanUsername, cleanEmail, hashPassword(password), String(name).trim(), driverId);
  }

  if (vehicle_id) {
    await syncVehicleDriverAssignment({ vehicleId: Number(vehicle_id), driverId });
  }

  const created = await db
    .prepare(
      `SELECT d.*, v.vehicle_no, v.vehicle_model, u.username, u.email
       FROM drivers d
       LEFT JOIN vehicles v ON v.id = d.vehicle_id
       LEFT JOIN users u ON u.driver_id = d.id
       WHERE d.id = ?`
    )
    .get(driverId);
  res.status(201).json(created);
});

// PUT /api/drivers/:id
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.prepare('SELECT * FROM drivers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Driver not found.' });

  const { name, license_no, phone, address, vehicle_id, username, email, password } =
    req.body || {};

  const updatedName = name !== undefined ? String(name).trim() : existing.name;
  await db.prepare(
    `UPDATE drivers
     SET name = ?, license_no = ?, phone = ?, address = ?
     WHERE id = ?`
  ).run(
    updatedName,
    license_no !== undefined ? String(license_no).trim() : existing.license_no,
    phone !== undefined ? String(phone).trim() : existing.phone,
    address !== undefined ? String(address).trim() : existing.address,
    id
  );

  // Sync driver name to linked records
  if (updatedName !== existing.name) {
    await db.prepare('UPDATE orders SET driver_name = ? WHERE driver_id = ?').run(updatedName, id);
    await db.prepare('UPDATE expenses SET driver_name = ? WHERE driver_id = ?').run(updatedName, id);
    await db.prepare('UPDATE users SET name = ? WHERE driver_id = ?').run(updatedName, id);
  }

  // Update or create login credentials
  const linkedUser = await db.prepare('SELECT * FROM users WHERE driver_id = ?').get(id);
  const cleanUsername = username !== undefined ? String(username).trim() : linkedUser?.username || '';
  const cleanEmail = email !== undefined ? String(email).trim() : linkedUser?.email || '';

  if (linkedUser) {
    if (password && String(password).length < 12) {
      return res.status(400).json({ error: 'Driver password must be at least 12 characters.' });
    }
    if (cleanUsername && cleanEmail) {
      const dup = await db
        .prepare('SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ?')
        .get(cleanUsername, cleanEmail, linkedUser.id);
      if (dup) {
        return res.status(409).json({ error: 'Username or email is already used by another account.' });
      }
      await db.prepare('UPDATE users SET username = ?, email = ?, name = ? WHERE id = ?').run(
        cleanUsername,
        cleanEmail,
        updatedName,
        linkedUser.id
      );
    }
    if (password && String(password).length >= 12) {
      await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
        hashPassword(password),
        linkedUser.id
      );
    }
  } else if (cleanUsername && cleanEmail && password) {
    if (String(password).length < 12) {
      return res.status(400).json({ error: 'Driver password must be at least 12 characters.' });
    }
    const dup = await db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(cleanUsername, cleanEmail);
    if (dup) {
      return res.status(409).json({ error: 'Username or email is already taken.' });
    }
    await db.prepare(
      `INSERT INTO users (username, email, password_hash, role, name, driver_id)
       VALUES (?, ?, ?, 'driver', ?, ?)`
    ).run(cleanUsername, cleanEmail, hashPassword(password), updatedName, id);
  }

  if (vehicle_id !== undefined) {
    if (vehicle_id) {
      await syncVehicleDriverAssignment({ vehicleId: Number(vehicle_id), driverId: id });
    } else {
      await db.prepare('UPDATE vehicles SET driver_id = NULL WHERE driver_id = ?').run(id);
      await db.prepare('UPDATE drivers SET vehicle_id = NULL WHERE id = ?').run(id);
    }
  }

  const updated = await db
    .prepare(
      `SELECT d.*, v.vehicle_no, v.vehicle_model, u.username, u.email
       FROM drivers d
       LEFT JOIN vehicles v ON v.id = d.vehicle_id
       LEFT JOIN users u ON u.driver_id = d.id
       WHERE d.id = ?`
    )
    .get(id);
  res.json(updated);
});

// DELETE /api/drivers/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  await db.prepare('UPDATE vehicles SET driver_id = NULL WHERE driver_id = ?').run(id);
  await db.prepare('DELETE FROM users WHERE driver_id = ?').run(id);
  const info = await db.prepare('DELETE FROM drivers WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Driver not found.' });
  res.json({ ok: true });
});

module.exports = router;
