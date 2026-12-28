import { useEffect, useState } from 'react';
import { Fragment } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Download,
  Printer,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Layout from '../../components/Layout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import {
  exportToCsv,
  formatDate,
  formatDateTime,
  formatINR,
  PAYMENT_MODES,
  shiftWeekISO,
} from '../../utils';

export default function SalariesPage() {
  const toast = useToast();
  const [weekStart, setWeekStart] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  // Mark paid modal
  const [payDriver, setPayDriver] = useState(null);
  const [payMode, setPayMode] = useState('Cash');
  const [payNotes, setPayNotes] = useState('');
  const [paying, setPaying] = useState(false);

  async function load(targetWeek = '') {
    try {
      setLoading(true);
      const res = await apiFetch(
        `/api/salaries${targetWeek ? `?weekStart=${encodeURIComponent(targetWeek)}` : ''}`
      );
      setData(res);
      setWeekStart(res.weekStart);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function confirmMarkPaid(e) {
    e.preventDefault();
    if (!payDriver) return;
    setPaying(true);
    try {
      const res = await apiFetch('/api/salaries/mark-paid', {
        method: 'POST',
        body: {
          driver_id: payDriver.driver_id,
          week_start: payDriver.week_start,
          payment_mode: payMode,
          notes: payNotes,
        },
      });
      toast.success(res.message);
      setPayDriver(null);
      setPayNotes('');
      load(weekStart);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPaying(false);
    }
  }

  function handleExportCsv() {
    if (!data?.report) return;
    exportToCsv(`maruthi-weekly-salary-${data.weekStart}.csv`, data.report, [
      { key: 'driver_name', label: 'Driver Name' },
      { key: 'vehicle_no', label: 'Vehicle No' },
      { key: 'week_start', label: 'Week Start' },
      { key: 'week_end', label: 'Week End' },
      { key: 'loads_count', label: 'Loads Completed' },
      { key: 'rate_per_load', label: 'Rate Per Load (INR)' },
      { key: 'total_salary', label: 'Total Salary (INR)' },
      { key: 'paid_salary', label: 'Paid (INR)' },
      { key: 'unpaid_salary', label: 'Unpaid (INR)' },
      { key: 'status', label: 'Status' },
    ]);
  }

  return (
    <Layout
      title="Driver Weekly Salary Report"
      subtitle="Automatic ₹500 per completed load — settle weekly salaries for every driver"
      actions={
        <>
          <button onClick={handleExportCsv} className="btn-secondary">
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button onClick={() => window.print()} className="btn-dark">
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </>
      }
    >
      {/* Week Switcher */}
      <div className="no-print card mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <button onClick={() => load(shiftWeekISO(weekStart, -1))} className="btn-secondary py-2">
          <ChevronLeft className="h-4 w-4" />
          Previous Week
        </button>
        <div className="text-center">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
            Weekly Salary Period (Mon – Sun)
          </div>
          <div className="text-sm font-extrabold text-slate-900">
            {data ? `${formatDate(data.weekStart)} — ${formatDate(data.weekEnd)}` : '...'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => load('')} className="btn-secondary py-2 text-xs">
            This Week
          </button>
          <button onClick={() => load(shiftWeekISO(weekStart, 1))} className="btn-secondary py-2">
            Next Week
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div id="print-area">
        {/* Weekly Summary */}
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card px-4 py-3">
            <div className="text-[11px] font-semibold uppercase text-slate-400">Loads Completed</div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {data?.summary?.totalLoads || 0}
            </div>
          </div>
          <div className="card px-4 py-3">
            <div className="text-[11px] font-semibold uppercase text-slate-400">Total Salary</div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {formatINR(data?.summary?.totalSalary || 0)}
            </div>
          </div>
          <div className="card px-4 py-3">
            <div className="text-[11px] font-semibold uppercase text-slate-400">Paid</div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-700">
              {formatINR(data?.summary?.paidSalary || 0)}
            </div>
          </div>
          <div className="card px-4 py-3">
            <div className="text-[11px] font-semibold uppercase text-slate-400">Unpaid Balance</div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-rose-600">
              {formatINR(data?.summary?.unpaidSalary || 0)}
            </div>
          </div>
        </div>

        {/* Driver Salary Table */}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Driver</th>
                  <th className="table-th">Vehicle No</th>
                  <th className="table-th">Loads</th>
                  <th className="table-th">Rate</th>
                  <th className="table-th">Total Salary</th>
                  <th className="table-th">Paid</th>
                  <th className="table-th">Unpaid</th>
                  <th className="table-th">Status</th>
                  <th className="no-print table-th text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-400">
                      Loading weekly salary report...
                    </td>
                  </tr>
                ) : (data?.report || []).length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-400">
                      No drivers found.
                    </td>
                  </tr>
                ) : (
                  data.report.map((r) => (
                    <Fragment key={r.driver_id}>
                      <tr key={r.driver_id} className="hover:bg-slate-50/70">
                        <td className="table-td">
                          <div className="font-bold text-slate-900">{r.driver_name}</div>
                          <div className="text-xs text-slate-400">{r.phone || '—'}</div>
                        </td>
                        <td className="table-td font-semibold text-slate-700">{r.vehicle_no}</td>
                        <td className="table-td tabular-nums font-bold text-slate-900">
                          {r.loads_count}
                        </td>
                        <td className="table-td tabular-nums text-slate-500">₹500</td>
                        <td className="table-td tabular-nums font-extrabold text-slate-900">
                          {formatINR(r.total_salary)}
                        </td>
                        <td className="table-td tabular-nums font-semibold text-emerald-700">
                          {formatINR(r.paid_salary)}
                        </td>
                        <td className="table-td tabular-nums font-bold text-rose-600">
                          {formatINR(r.unpaid_salary)}
                        </td>
                        <td className="table-td">
                          <StatusBadge
                            label={r.status}
                            tone={
                              r.status === 'Paid'
                                ? 'emerald'
                                : r.status === 'Pending' || r.status === 'Partial'
                                ? 'amber'
                                : 'slate'
                            }
                          />
                        </td>
                        <td className="no-print table-td">
                          <div className="flex items-center justify-end gap-2">
                            {r.loads_count > 0 && (
                              <button
                                onClick={() =>
                                  setExpandedId(expandedId === r.driver_id ? null : r.driver_id)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                              >
                                Loads
                                {expandedId === r.driver_id ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                            {r.unpaid_salary > 0 && (
                              <button
                                onClick={() => {
                                  setPayDriver(r);
                                  setPayMode('Cash');
                                  setPayNotes('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Mark Paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {expandedId === r.driver_id && (
                        <tr key={`${r.driver_id}-loads`} className="bg-slate-50/90">
                          <td colSpan={9} className="px-6 py-4">
                            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                              Completed Load Details ({r.loads.length})
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {r.loads.map((l) => (
                                <div
                                  key={l.id}
                                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                                >
                                  <div>
                                    <div className="font-bold text-slate-800">
                                      {l.order_code} · Load #{l.load_number}
                                    </div>
                                    <div className="text-slate-500">
                                      {l.client_name} · {l.material}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      {formatDateTime(l.completed_at)}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="tabular-nums font-extrabold text-emerald-700">
                                      +₹{l.salary_amount}
                                    </div>
                                    <StatusBadge
                                      label={l.salary_paid ? 'Paid' : 'Pending'}
                                      className="mt-1"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Weekly History */}
      {data?.weeklyHistory?.length > 0 && (
        <div className="no-print card mt-6 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">Past Weekly Totals</h2>
          </div>
          <div className="flex flex-wrap gap-2.5 p-4">
            {data.weeklyHistory.map((w) => (
              <button
                key={w.week_start}
                onClick={() => load(w.week_start)}
                className={`rounded-xl border px-4 py-2.5 text-left text-xs transition ${
                  w.week_start === weekStart
                    ? 'border-amber-400 bg-amber-50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="font-bold text-slate-900">Week of {formatDate(w.week_start)}</div>
                <div className="mt-0.5 tabular-nums text-slate-500">
                  {w.total_loads} loads · {formatINR(w.total_salary)}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mark Paid Modal */}
      <Modal
        open={Boolean(payDriver)}
        onClose={() => setPayDriver(null)}
        title="Settle Weekly Driver Salary"
        subtitle={
          payDriver
            ? `${payDriver.driver_name} (${formatDate(payDriver.week_start)} – ${formatDate(
                payDriver.week_end
              )})`
            : ''
        }
        maxWidth="max-w-md"
      >
        {payDriver && (
          <form onSubmit={confirmMarkPaid} className="space-y-4">
            <div className="rounded-xl bg-emerald-50 p-4 text-center">
              <div className="text-xs font-semibold uppercase text-emerald-700">
                {payDriver.loads_count} completed loads × ₹500
              </div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-emerald-800">
                {formatINR(payDriver.total_salary)}
              </div>
            </div>

            <div>
              <label className="label-text">Payment Mode</label>
              <select
                value={payMode}
                onChange={(e) => setPayMode(e.target.value)}
                className="input-field"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">Notes (optional)</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="UPI ref, hand-cash note..."
                className="input-field"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayDriver(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={paying} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
                {paying ? 'Processing...' : 'Confirm Mark Paid'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
}
