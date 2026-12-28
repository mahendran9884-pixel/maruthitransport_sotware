import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  TrendingUp,
  Receipt,
  Clock,
  AlertTriangle,
  Package,
  Truck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { apiFetch } from '../../api';
import { formatDate, formatDateTime, formatINR } from '../../utils';

const PIE_COLORS = ['#f59e0b', '#0f172a', '#0284c7', '#10b981', '#e11d48', '#7c3aed', '#64748b'];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    try {
      setLoading(true);
      const res = await apiFetch('/api/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <Layout title="Dashboard" subtitle="Overview of revenue, profits & expenses">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-28 animate-pulse bg-slate-100/80" />
          ))}
        </div>
      </Layout>
    );
  }

  if (error || !data) {
    return (
      <Layout title="Dashboard">
        <div className="card p-6 text-sm text-rose-600">{error || 'Could not load dashboard.'}</div>
      </Layout>
    );
  }

  const { kpis, charts, docAlerts, recentOrders, recentCompletions } = data;

  return (
    <Layout
      title="Admin Dashboard"
      subtitle="Live revenue, expenses, profits, orders & fleet health"
      actions={
        <>
          <Link to="/admin/orders" className="btn-secondary">
            <Package className="h-4 w-4" />
            Manage Orders
          </Link>
          <Link to="/admin/home" className="btn-primary">
            Add Client
          </Link>
        </>
      }
    >
      {/* Main KPI Row: Revenue, Profit, Expenses, Pending */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Revenue"
          value={formatINR(kpis.totalRevenue)}
          subtitle={`${formatINR(kpis.collectedRevenue)} collected`}
          icon={IndianRupee}
          accent="amber"
        />
        <StatCard
          title="Net Profit"
          value={formatINR(kpis.netProfit)}
          subtitle={kpis.netProfit >= 0 ? 'Revenue minus all expenses' : 'Expenses exceed revenue'}
          icon={TrendingUp}
          accent={kpis.netProfit >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          title="Total Expenses"
          value={formatINR(kpis.totalExpenses)}
          subtitle={`Ops ${formatINR(kpis.operatingExpenses)} + Driver ${formatINR(kpis.driverSalaries)}`}
          icon={Receipt}
          accent="rose"
        />
        <StatCard
          title="Pending Payments"
          value={formatINR(kpis.pendingPayments)}
          subtitle={`Driver unpaid: ${formatINR(kpis.unpaidDriverSalaries)}`}
          icon={Clock}
          accent="blue"
        />
      </div>

      {/* Secondary Quick Metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Active Orders
          </div>
          <div className="tabular-nums mt-1 text-xl font-bold text-slate-900">
            {kpis.activeOrders}{' '}
            <span className="text-xs font-medium text-slate-400">/ {kpis.totalOrders} total</span>
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Loads Completed
          </div>
          <div className="tabular-nums mt-1 text-xl font-bold text-emerald-700">
            {kpis.totalLoadsCompleted}{' '}
            <span className="text-xs font-medium text-slate-400">/ {kpis.totalLoadsOrdered}</span>
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Clients
          </div>
          <div className="tabular-nums mt-1 text-xl font-bold text-slate-900">{kpis.clients}</div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Fleet &amp; Drivers
          </div>
          <div className="tabular-nums mt-1 text-xl font-bold text-slate-900">
            {kpis.vehicles} <span className="text-xs font-medium text-slate-400">trucks</span> ·{' '}
            {kpis.drivers} <span className="text-xs font-medium text-slate-400">drivers</span>
          </div>
        </div>
      </div>

      {/* Charts Row (Revenue vs Expenses + Expense Pie Chart) */}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="card p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Financial Overview</h2>
              <p className="text-xs text-slate-500">Revenue, collected payments, expenses &amp; profit</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.financialSummary} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                />
                <Tooltip
                  formatter={(v) => [formatINR(v), 'Amount']}
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={64}>
                  {charts.financialSummary.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={
                        entry.name === 'Revenue'
                          ? '#f59e0b'
                          : entry.name === 'Collected'
                          ? '#0284c7'
                          : entry.name === 'Expenses'
                          ? '#e11d48'
                          : '#10b981'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Expenses Breakdown</h2>
              <p className="text-xs text-slate-500">Diesel, tyre puncture, loading, food &amp; driver pay</p>
            </div>
            <Link to="/admin/expenses" className="text-xs font-semibold text-amber-700 hover:underline">
              View all
            </Link>
          </div>
          {charts.expensesByType.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-slate-400">
              No expenses recorded yet.
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-60 w-full sm:w-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.expensesByType}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {charts.expensesByType.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatINR(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full flex-1 space-y-2.5">
                {charts.expensesByType.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="truncate font-medium text-slate-700">{item.name}</span>
                    </div>
                    <span className="tabular-nums font-bold text-slate-900">
                      {formatINR(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Vehicle Document Expiry Alerts */}
      {docAlerts.length > 0 && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h2 className="text-sm font-bold text-amber-950">
                Vehicle Document Alerts ({docAlerts.length})
              </h2>
            </div>
            <Link
              to="/admin/tracking"
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:underline"
            >
              Update Fleet Docs
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {docAlerts.map((a, idx) => (
              <div
                key={`${a.vehicle_id}-${a.document}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-amber-200/80 bg-white px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{a.vehicle_no}</div>
                  <div className="text-slate-500">
                    {a.document} • {formatDate(a.expiry_date)}
                  </div>
                </div>
                <StatusBadge
                  label={a.days_left < 0 ? `Expired ${Math.abs(a.days_left)}d ago` : `${a.days_left}d left`}
                  tone={a.days_left < 0 ? 'rose' : 'amber'}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Orders & Driver Completions */}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="card overflow-hidden xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-amber-700 hover:underline">
              View all orders
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Order ID</th>
                  <th className="table-th">Client</th>
                  <th className="table-th">Vehicle / Driver</th>
                  <th className="table-th">Loads</th>
                  <th className="table-th">Amount</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="table-td font-bold text-slate-900">{o.order_code}</td>
                    <td className="table-td">
                      <div className="font-semibold text-slate-800">{o.client_name}</div>
                      <div className="text-xs text-slate-400">{o.material}</div>
                    </td>
                    <td className="table-td">
                      <div className="flex items-center gap-1.5 font-medium text-slate-800">
                        <Truck className="h-3.5 w-3.5 text-slate-400" />
                        {o.vehicle_no || '—'}
                      </div>
                      <div className="text-xs text-slate-400">{o.driver_name || 'Unassigned'}</div>
                    </td>
                    <td className="table-td tabular-nums font-semibold">
                      {o.completed_loads}/{o.load_count}
                    </td>
                    <td className="table-td tabular-nums font-semibold text-slate-900">
                      {formatINR(o.total_amount)}
                    </td>
                    <td className="table-td">
                      <StatusBadge label={o.status} />
                    </td>
                  </tr>
                ))}
                {recentOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">
                      No orders created yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">Recent Completed Loads</h2>
            <Link to="/admin/salaries" className="text-xs font-semibold text-amber-700 hover:underline">
              Salary report
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentCompletions.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {c.driver_name || 'Driver'} · {c.order_code}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      Load #{c.load_number} ({c.material}) · {formatDateTime(c.completed_at)}
                    </div>
                  </div>
                </div>
                <span className="tabular-nums shrink-0 rounded-md bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">
                  +{formatINR(c.salary_amount)}
                </span>
              </div>
            ))}
            {recentCompletions.length === 0 && (
              <div className="px-5 py-10 text-center text-sm text-slate-400">
                No completed loads yet. Drivers can slide to complete ₹500 per load.
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
