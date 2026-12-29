const asyncRouter = require('../asyncRouter');
const { db } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = asyncRouter();
router.use(requireAuth, requireRole('admin'));

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

router.get('/', async (req, res) => {
  // Revenue: total order value + collected payments
  const orderTotals = await db
    .prepare(
      `SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(total_amount), 0) AS total_order_revenue,
        COALESCE(SUM(load_count), 0) AS total_loads_ordered,
        COALESCE(SUM(completed_loads), 0) AS total_loads_completed,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_orders,
        SUM(CASE WHEN status IN ('Pending', 'In Progress', 'Not Completed') THEN 1 ELSE 0 END) AS active_orders
       FROM orders`
    )
    .get();

  const paymentTotals = await db
    .prepare(
      `SELECT
        COALESCE(SUM(amount_paid), 0) AS total_collected,
        COALESCE(SUM(CASE WHEN total_amount > amount_paid THEN total_amount - amount_paid ELSE 0 END), 0) AS total_pending_payments
       FROM payments`
    )
    .get();

  const expenseTotals = await db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS total_operating_expenses FROM expenses')
    .get();

  const salaryTotals = await db
    .prepare(
      `SELECT
        COALESCE(SUM(salary_amount), 0) AS total_driver_salaries,
        COALESCE(SUM(CASE WHEN salary_paid = 0 THEN salary_amount ELSE 0 END), 0) AS unpaid_driver_salaries,
        COUNT(*) AS total_completed_load_entries
       FROM load_completions`
    )
    .get();

  const revenue = Number(orderTotals.total_order_revenue || 0);
  const operatingExpenses = Number(expenseTotals.total_operating_expenses || 0);
  const driverSalaries = Number(salaryTotals.total_driver_salaries || 0);
  const totalExpenses = operatingExpenses + driverSalaries;
  const netProfit = revenue - totalExpenses;

  // Expenses breakdown by type (for pie chart)
  const expByType = await db
    .prepare(
      `SELECT expense_type AS name, COALESCE(SUM(amount), 0) AS value
       FROM expenses
       GROUP BY expense_type
       ORDER BY value DESC`
    )
    .all();

  if (driverSalaries > 0) {
    expByType.push({ name: 'Driver Salary (₹500/load)', value: driverSalaries });
  }

  // Material breakdown (for pie/bar chart)
  const materials = await db
    .prepare(
      `SELECT material AS name, COALESCE(SUM(load_count), 0) AS loads, COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
       WHERE material != ''
       GROUP BY material
       ORDER BY revenue DESC`
    )
    .all();

  // Order status counts
  const orderStatus = await db
    .prepare(
      `SELECT status AS name, COUNT(*) AS value
       FROM orders
       GROUP BY status`
    )
    .all();

  // Expiring vehicle documents (expired or <= 30 days)
  const vehicles = await db.prepare('SELECT * FROM vehicles ORDER BY vehicle_no').all();
  const docFields = [
    { key: 'fitness_expiry', label: 'Fitness' },
    { key: 'pollution_expiry', label: 'Pollution' },
    { key: 'tax_expiry', label: 'Tax' },
    { key: 'insurance_expiry', label: 'Insurance' },
    { key: 'permit_expiry', label: 'Permit' },
  ];
  const docAlerts = [];
  for (const v of vehicles) {
    for (const f of docFields) {
      const days = daysUntil(v[f.key]);
      if (days !== null && days <= 30) {
        docAlerts.push({
          vehicle_id: v.id,
          vehicle_no: v.vehicle_no,
          document: f.label,
          expiry_date: v[f.key],
          days_left: days,
          status: days < 0 ? 'expired' : 'expiring',
        });
      }
    }
  }
  docAlerts.sort((a, b) => a.days_left - b.days_left);

  // Counts
  const counts = {
    clients: (await db.prepare('SELECT COUNT(*) AS c FROM clients').get()).c,
    vehicles: vehicles.length,
    drivers: (await db.prepare('SELECT COUNT(*) AS c FROM drivers').get()).c,
  };

  // Recent orders & recent completions
  const recentOrders = await db
    .prepare(
      `SELECT id, order_code, client_name, site, material, vehicle_no, driver_name,
              load_count, completed_loads, total_amount, status, order_date
       FROM orders
       ORDER BY id DESC
       LIMIT 6`
    )
    .all();

  const recentCompletions = await db
    .prepare(
      `SELECT id, order_code, driver_name, vehicle_no, client_name, material, load_number,
              salary_amount, completed_at
       FROM load_completions
       ORDER BY id DESC
       LIMIT 6`
    )
    .all();

  res.json({
    kpis: {
      totalRevenue: revenue,
      collectedRevenue: Number(paymentTotals.total_collected || 0),
      pendingPayments: Number(paymentTotals.total_pending_payments || 0),
      operatingExpenses,
      driverSalaries,
      unpaidDriverSalaries: Number(salaryTotals.unpaid_driver_salaries || 0),
      totalExpenses,
      netProfit,
      totalOrders: orderTotals.total_orders || 0,
      activeOrders: orderTotals.active_orders || 0,
      completedOrders: orderTotals.completed_orders || 0,
      totalLoadsOrdered: orderTotals.total_loads_ordered || 0,
      totalLoadsCompleted: orderTotals.total_loads_completed || 0,
      ...counts,
    },
    charts: {
      financialSummary: [
        { name: 'Revenue', amount: revenue },
        { name: 'Collected', amount: Number(paymentTotals.total_collected || 0) },
        { name: 'Expenses', amount: totalExpenses },
        { name: 'Net Profit', amount: Math.max(netProfit, 0) },
      ],
      expensesByType: expByType,
      materials,
      orderStatus,
    },
    docAlerts,
    recentOrders,
    recentCompletions,
  });
});

module.exports = router;
