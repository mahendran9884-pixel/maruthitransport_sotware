const asyncRouter = require('../asyncRouter');
const { db, getWeekBounds, withTransaction, usePostgres } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('driver'));

// Helper: ensure user is linked to a driver record
function getDriverId(req) {
  return req.user?.driver_id || null;
}

// GET /api/driver/orders
router.get('/orders', async (req, res) => {
  const driverId = getDriverId(req);
  if (!driverId) {
    return res.json({ orders: [], driver: null });
  }

  const driver = await db
    .prepare(
      `SELECT d.*, v.vehicle_no, v.vehicle_model
       FROM drivers d
       LEFT JOIN vehicles v ON v.id = d.vehicle_id
       WHERE d.id = ?`
    )
    .get(driverId);

  // Match orders assigned directly to this driver OR to the driver's currently assigned vehicle
  const orders = driver?.vehicle_id
    ? await db
        .prepare(
          `SELECT * FROM orders
           WHERE driver_id = ? OR vehicle_id = ?
           ORDER BY
             CASE WHEN status = 'Completed' THEN 1 ELSE 0 END ASC,
             id DESC`
        )
        .all(driverId, driver.vehicle_id)
    : await db
        .prepare(
          `SELECT * FROM orders
           WHERE driver_id = ?
           ORDER BY
             CASE WHEN status = 'Completed' THEN 1 ELSE 0 END ASC,
             id DESC`
        )
        .all(driverId);

  const { status } = req.query;
  const filtered =
    status === 'Completed'
      ? orders.filter((o) => o.status === 'Completed')
      : status === 'Not Completed'
      ? orders.filter((o) => o.status !== 'Completed')
      : orders;

  res.json({ driver, orders: filtered });
});

// POST /api/driver/orders/:id/complete-load  (triggered by Slide to Complete ₹500!)
router.post('/orders/:id/complete-load', async (req, res) => {
  const driverId = getDriverId(req);
  if (!driverId) {
    return res.status(400).json({ error: 'No driver profile is linked to this login.' });
  }

  const driver = await db
    .prepare(
      `SELECT d.*, v.vehicle_no FROM drivers d LEFT JOIN vehicles v ON v.id = d.vehicle_id WHERE d.id = ?`
    )
    .get(driverId);

  const orderId = Number(req.params.id);
  const { weekStart } = getWeekBounds(new Date());
  const outcome = await withTransaction(async (tx) => {
    const order = await tx
      .prepare(`SELECT * FROM orders WHERE id = ?${usePostgres ? ' FOR UPDATE' : ''}`)
      .get(orderId);
    if (!order) return { status: 404, error: 'Order not found.' };

    const ownsOrder =
      order.driver_id === driverId || (driver.vehicle_id && order.vehicle_id === driver.vehicle_id);
    if (!ownsOrder) return { status: 403, error: 'This order is not assigned to your vehicle.' };
    if (order.completed_loads >= order.load_count || order.status === 'Completed') {
      return { status: 400, error: 'All loads for this order are already completed.' };
    }

    const nextLoadNum = order.completed_loads + 1;
    const newStatus = nextLoadNum >= order.load_count ? 'Completed' : 'In Progress';
    await tx.prepare(
      'UPDATE orders SET completed_loads = ?, status = ?, driver_id = ?, driver_name = ? WHERE id = ?'
    ).run(nextLoadNum, newStatus, driverId, driver.name, order.id);

    const compRes = await tx
      .prepare(
        `INSERT INTO load_completions (
          order_id, order_code, driver_id, driver_name, vehicle_no, client_name,
          site, material, load_number, salary_amount, week_start
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 500, ?)`
      )
      .run(
        order.id,
        order.order_code,
        driverId,
        driver.name,
        order.vehicle_no || driver.vehicle_no || '',
        order.client_name,
        order.site,
        order.material,
        nextLoadNum,
        weekStart
      );

    return {
      ok: true,
      salaryAdded: 500,
      order: await tx.prepare('SELECT * FROM orders WHERE id = ?').get(order.id),
      completion: await tx.prepare('SELECT * FROM load_completions WHERE id = ?').get(compRes.lastInsertRowid),
      message: `Load ${nextLoadNum}/${order.load_count} completed! ₹500 added to your weekly salary.`,
    };
  });
  if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
  res.json(outcome);
});

// GET /api/driver/payments
router.get('/payments', async (req, res) => {
  const driverId = getDriverId(req);
  if (!driverId) {
    return res.json({
      summary: { totalLoads: 0, totalEarned: 0, paidAmount: 0, unpaidAmount: 0, thisWeekLoads: 0, thisWeekSalary: 0 },
      weeklyReports: [],
      completions: [],
    });
  }

  const completions = await db
    .prepare(
      `SELECT * FROM load_completions
       WHERE driver_id = ?
       ORDER BY completed_at DESC, id DESC`
    )
    .all(driverId);

  const { weekStart: currentWeekStart, weekEnd: currentWeekEnd } = getWeekBounds();

  let totalEarned = 0;
  let paidAmount = 0;
  let thisWeekLoads = 0;
  let thisWeekSalary = 0;
  const weekMap = {};

  for (const c of completions) {
    const amt = Number(c.salary_amount || 500);
    totalEarned += amt;
    if (c.salary_paid === 1) paidAmount += amt;
    if (c.week_start === currentWeekStart) {
      thisWeekLoads += 1;
      thisWeekSalary += amt;
    }

    if (!weekMap[c.week_start]) {
      const wb = getWeekBounds(`${c.week_start}T00:00:00`);
      const payout = await db
        .prepare('SELECT * FROM driver_salary_payouts WHERE driver_id = ? AND week_start = ?')
        .get(driverId, c.week_start);
      weekMap[c.week_start] = {
        week_start: wb.weekStart,
        week_end: wb.weekEnd,
        loads_count: 0,
        total_salary: 0,
        paid_salary: 0,
        unpaid_salary: 0,
        payment_mode: payout?.payment_mode || '',
        paid_date: payout?.paid_date || '',
      };
    }
    const w = weekMap[c.week_start];
    w.loads_count += 1;
    w.total_salary += amt;
    if (c.salary_paid === 1) w.paid_salary += amt;
    else w.unpaid_salary += amt;
  }

  const weeklyReports = Object.values(weekMap)
    .map((w) => ({
      ...w,
      status:
        w.unpaid_salary <= 0 ? 'Paid' : w.paid_salary > 0 ? 'Partial' : 'Pending',
    }))
    .sort((a, b) => (a.week_start < b.week_start ? 1 : -1));

  res.json({
    currentWeekStart,
    currentWeekEnd,
    summary: {
      totalLoads: completions.length,
      totalEarned,
      paidAmount,
      unpaidAmount: totalEarned - paidAmount,
      thisWeekLoads,
      thisWeekSalary,
    },
    weeklyReports,
    completions,
  });
});

module.exports = router;
