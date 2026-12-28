import { useEffect, useState } from 'react';
import { Wallet, CheckCircle2, Clock, CalendarDays, Layers } from 'lucide-react';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import { formatDate, formatDateTime, formatINR } from '../../utils';

export default function DriverPaymentsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      setLoading(true);
      const res = await apiFetch('/api/driver/payments');
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <Layout title="My Payments & Weekly Salary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      </Layout>
    );
  }

  const s = data?.summary || {
    totalLoads: 0,
    totalEarned: 0,
    paidAmount: 0,
    unpaidAmount: 0,
    thisWeekLoads: 0,
    thisWeekSalary: 0,
  };

  return (
    <Layout
      title="My Payments & Weekly Salary"
      subtitle="₹500 per completed load • Weekly Monday–Sunday salary summary"
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="This Week Salary"
          value={formatINR(s.thisWeekSalary)}
          subtitle={`${s.thisWeekLoads} loads completed`}
          icon={CalendarDays}
          accent="amber"
        />
        <StatCard
          title="Unpaid (Pending)"
          value={formatINR(s.unpaidAmount)}
          subtitle="Awaiting weekly payout"
          icon={Clock}
          accent="rose"
        />
        <StatCard
          title="Paid Amount"
          value={formatINR(s.paidAmount)}
          subtitle="Settled by Admin"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Total Earned"
          value={formatINR(s.totalEarned)}
          subtitle={`${s.totalLoads} total loads × ₹500`}
          icon={Wallet}
          accent="blue"
        />
      </div>

      {/* Weekly Salary Report Table */}
      <div className="card mt-6 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Weekly Salary Report</h2>
          <p className="text-xs text-slate-500">Breakdown by week (Monday to Sunday)</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Week Period</th>
                <th className="table-th">Loads</th>
                <th className="table-th">Total Salary</th>
                <th className="table-th">Paid</th>
                <th className="table-th">Pending</th>
                <th className="table-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {(data?.weeklyReports || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    No completed loads yet. Complete an order using the slider to earn ₹500/load.
                  </td>
                </tr>
              ) : (
                data.weeklyReports.map((w) => (
                  <tr key={w.week_start} className="hover:bg-slate-50/70">
                    <td className="table-td font-bold text-slate-900">
                      {formatDate(w.week_start)} — {formatDate(w.week_end)}
                    </td>
                    <td className="table-td tabular-nums font-bold">{w.loads_count}</td>
                    <td className="table-td tabular-nums font-extrabold text-slate-900">
                      {formatINR(w.total_salary)}
                    </td>
                    <td className="table-td tabular-nums font-semibold text-emerald-700">
                      {formatINR(w.paid_salary)}
                    </td>
                    <td className="table-td tabular-nums font-bold text-rose-600">
                      {formatINR(w.unpaid_salary)}
                    </td>
                    <td className="table-td">
                      <StatusBadge label={w.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Load Completion Log */}
      <div className="card mt-6 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Completed Loads History</h2>
          <p className="text-xs text-slate-500">Every completed load adds ₹500 automatically</p>
        </div>
        <div className="divide-y divide-slate-100">
          {(data?.completions || []).length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-400">
              No load history yet.
            </div>
          ) : (
            data.completions.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {c.order_code} · Load #{c.load_number} ({c.material})
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.client_name} • {c.site} • {formatDateTime(c.completed_at)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge label={c.salary_paid ? 'Paid' : 'Pending'} />
                  <span className="tabular-nums text-sm font-extrabold text-emerald-700">
                    +{formatINR(c.salary_amount)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
