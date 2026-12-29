const asyncRouter = require('../asyncRouter');
const { db, getWeekBounds, todayISO, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

// GET /api/salaries?weekStart=YYYY-MM-DD
router.get('/', async (req, res) => {
  const { weekStart: requestedWeek } = req.query;
  const bounds = requestedWeek ? getWeekBounds(`${requestedWeek}T00:00:00`) : getWeekBounds();
  const { weekStart, weekEnd } = bounds;

  const drivers = await db
    .prepare(
      `SELECT d.id, d.name, d.phone, d.license_no, v.vehicle_no
       FROM drivers d
       LEFT JOIN vehicles v ON v.id = d.vehicle_id
       ORDER BY d.name`
    )
    .all();

  const report = await Promise.all(drivers.map(async (driver) => {
    const loads = await db
      .prepare(
        `SELECT * FROM load_completions
         WHERE driver_id = ? AND week_start = ?
         ORDER BY completed_at DESC, id DESC`
      )
      .all(driver.id, weekStart);

    const loadsCount = loads.length;
    const totalSalary = loads.reduce((s, l) => s + Number(l.salary_amount || 500), 0);
    const paidSalary = loads
      .filter((l) => l.salary_paid === 1)
      .reduce((s, l) => s + Number(l.salary_amount || 500), 0);
    const unpaidSalary = totalSalary - paidSalary;

    const payout = await db
      .prepare('SELECT * FROM driver_salary_payouts WHERE driver_id = ? AND week_start = ?')
      .get(driver.id, weekStart);

    let status = 'No Loads';
    if (loadsCount > 0) {
      if (unpaidSalary <= 0) status = 'Paid';
      else if (paidSalary > 0) status = 'Partial';
      else status = 'Pending';
    }

    return {
      driver_id: driver.id,
      driver_name: driver.name,
      phone: driver.phone,
      vehicle_no: driver.vehicle_no || '—',
      week_start: weekStart,
      week_end: weekEnd,
      loads_count: loadsCount,
      rate_per_load: 500,
      total_salary: totalSalary,
      paid_salary: paidSalary,
      unpaid_salary: unpaidSalary,
      status,
      payment_mode: payout?.payment_mode || '',
      paid_date: payout?.paid_date || '',
      loads,
    };
  }));

  // Also include recent weekly history across all weeks
  const weeklyHistory = await db
    .prepare(
      `SELECT week_start,
              COUNT(*) AS total_loads,
              SUM(salary_amount) AS total_salary,
              SUM(CASE WHEN salary_paid = 1 THEN salary_amount ELSE 0 END) AS paid_salary,
              SUM(CASE WHEN salary_paid = 0 THEN salary_amount ELSE 0 END) AS unpaid_salary
       FROM load_completions
       GROUP BY week_start
       ORDER BY week_start DESC
       LIMIT 12`
    )
    .all();

  const summary = report.reduce(
    (acc, r) => {
      acc.totalLoads += r.loads_count;
      acc.totalSalary += r.total_salary;
      acc.paidSalary += r.paid_salary;
      acc.unpaidSalary += r.unpaid_salary;
      return acc;
    },
    { totalLoads: 0, totalSalary: 0, paidSalary: 0, unpaidSalary: 0 }
  );

  res.json({ weekStart, weekEnd, summary, report, weeklyHistory });
});

// POST /api/salaries/mark-paid
router.post('/mark-paid', async (req, res) => {
  const { driver_id, week_start, payment_mode, notes } = req.body || {};
  const dId = Number(driver_id);
  if (!dId || !week_start) {
    return res.status(400).json({ error: 'driver_id and week_start are required.' });
  }

  const bounds = getWeekBounds(`${week_start}T00:00:00`);
  const outcome = await withTransaction(async (tx) => {
    const loads = await tx
      .prepare('SELECT * FROM load_completions WHERE driver_id = ? AND week_start = ?')
      .all(dId, bounds.weekStart);
    if (loads.length === 0) {
      return { error: 'No completed loads found for this driver in this week.' };
    }

    const paidDate = todayISO();
    const totalAmount = loads.reduce((sum, load) => sum + Number(load.salary_amount || 500), 0);
    await tx.prepare(
      'UPDATE load_completions SET salary_paid = 1, paid_at = ? WHERE driver_id = ? AND week_start = ?'
    ).run(paidDate, dId, bounds.weekStart);
    await tx.prepare(
      `INSERT INTO driver_salary_payouts (
        driver_id, week_start, week_end, loads_count, amount_per_load,
        total_amount, paid_amount, status, payment_mode, paid_date, notes
      ) VALUES (?, ?, ?, ?, 500, ?, ?, 'Paid', ?, ?, ?)
      ON CONFLICT(driver_id, week_start) DO UPDATE SET
        loads_count = excluded.loads_count,
        total_amount = excluded.total_amount,
        paid_amount = excluded.paid_amount,
        status = 'Paid',
        payment_mode = excluded.payment_mode,
        paid_date = excluded.paid_date,
        notes = excluded.notes`
    ).run(
      dId,
      bounds.weekStart,
      bounds.weekEnd,
      loads.length,
      totalAmount,
      totalAmount,
      String(payment_mode || 'Cash').trim(),
      paidDate,
      String(notes || '').trim()
    );
    return { totalAmount };
  });
  if (outcome.error) return res.status(400).json({ error: outcome.error });
  const { totalAmount } = outcome;
  res.json({ ok: true, message: `Marked ₹${totalAmount.toLocaleString('en-IN')} as paid.` });
});

module.exports = router;
