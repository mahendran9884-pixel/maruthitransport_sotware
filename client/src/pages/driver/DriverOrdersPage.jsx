import { useEffect, useState } from 'react';
import { Phone, MapPin, Package, Truck, CheckCircle2, Layers } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import SlideToComplete from '../../components/SlideToComplete';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import { formatDate, MATERIAL_OPTIONS } from '../../utils';

export default function DriverOrdersPage() {
  const toast = useToast();
  const [driver, setDriver] = useState(null);
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('Not Completed');
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      setLoading(true);
      const res = await apiFetch('/api/driver/orders');
      setDriver(res.driver);
      setOrders(res.orders || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCompleteLoad(order) {
    try {
      const res = await apiFetch(`/api/driver/orders/${order.id}/complete-load`, {
        method: 'POST',
      });
      toast.success(res.message);
      await load();
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  }

  const filtered = orders.filter((o) => {
    if (filter === 'Completed') return o.status === 'Completed';
    if (filter === 'Not Completed') return o.status !== 'Completed';
    return true;
  });

  const activeCount = orders.filter((o) => o.status !== 'Completed').length;
  const completedCount = orders.filter((o) => o.status === 'Completed').length;

  return (
    <Layout
      title="My Assigned Orders"
      subtitle={
        driver?.vehicle_no
          ? `Assigned Vehicle: ${driver.vehicle_no} (${driver.vehicle_model || 'Tipper'})`
          : 'Orders assigned by Admin to your vehicle appear here'
      }
    >
      {/* Vehicle Banner */}
      {driver?.vehicle_no && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 px-5 py-4 text-white shadow-soft">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
              <Truck className="h-6 w-6 stroke-[2.3]" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                Your Assigned Vehicle
              </div>
              <div className="text-lg font-extrabold tracking-wide">{driver.vehicle_no}</div>
            </div>
          </div>
          <div className="flex items-center gap-4 text-center">
            <div>
              <div className="tabular-nums text-xl font-extrabold text-amber-400">{activeCount}</div>
              <div className="text-[11px] text-slate-400">Active</div>
            </div>
            <div className="h-8 w-px bg-slate-700" />
            <div>
              <div className="tabular-nums text-xl font-extrabold text-emerald-400">
                {completedCount}
              </div>
              <div className="text-[11px] text-slate-400">Completed</div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {['Not Completed', 'Completed', 'All'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition sm:text-sm ${
                filter === f ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Per Completed Load: <span className="font-extrabold">₹500</span>
        </div>
      </div>

      {/* Order Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="card h-64 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-600">
            No {filter.toLowerCase()} orders assigned right now.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            When Admin assigns an order to your vehicle number, it will appear here immediately.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((order) => {
            const isDone = order.status === 'Completed' || order.completed_loads >= order.load_count;
            const remaining = Math.max(0, order.load_count - order.completed_loads);
            const pct =
              order.load_count > 0
                ? Math.round((order.completed_loads / order.load_count) * 100)
                : 0;

            return (
              <div key={order.id} className="card flex flex-col justify-between overflow-hidden">
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-slate-900">
                          {order.order_code}
                        </span>
                        <StatusBadge
                          label={isDone ? 'Completed' : order.status}
                          tone={isDone ? 'emerald' : 'amber'}
                        />
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {formatDate(order.order_date)} · {order.vehicle_no || '—'}
                      </div>
                    </div>
                    <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                      {order.material || 'Material'}
                    </span>
                  </div>

                  {/* Order Details */}
                  <div className="space-y-3 p-5 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Client Name
                        </div>
                        <div className="font-bold text-slate-900">{order.client_name}</div>
                      </div>
                      {order.client_phone && (
                        <a
                          href={`tel:${order.client_phone}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {order.client_phone}
                        </a>
                      )}
                    </div>

                    <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <div className="font-bold text-slate-900">{order.site || 'Delivery Site'}</div>
                        <div className="mt-0.5 text-slate-500">
                          {order.address || 'No full address provided'}
                        </div>
                      </div>
                    </div>

                    {order.notes && (
                      <div className="text-xs italic text-slate-500">Note: {order.notes}</div>
                    )}

                    {/* Progress */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Layers className="h-3.5 w-3.5" />
                          Loads Progress
                        </span>
                        <span className="tabular-nums text-slate-900">
                          {order.completed_loads} / {order.load_count} completed
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Slide to Complete Footer */}
                <div className="border-t border-slate-100 px-5 py-4">
                  {isDone ? (
                    <div className="flex items-center justify-center gap-2 rounded-full bg-emerald-50 py-3 text-sm font-bold text-emerald-700">
                      <CheckCircle2 className="h-5 w-5" />
                      All Loads Completed ({order.load_count} × ₹500 = ₹
                      {(order.load_count * 500).toLocaleString('en-IN')})
                    </div>
                  ) : (
                    <SlideToComplete
                      label={`Slide to complete Load ${order.completed_loads + 1}/${order.load_count} • ₹500`}
                      onComplete={() => handleCompleteLoad(order)}
                    />
                  )}
                  {!isDone && remaining > 1 && (
                    <p className="mt-2 text-center text-[11px] text-slate-400">
                      {remaining} loads remaining on this order — slide after each delivery.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Material Reference Pills (from workflow diagram) */}
      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Standard Transport Materials
        </div>
        <div className="flex flex-wrap gap-2">
          {MATERIAL_OPTIONS.map((m) => (
            <span
              key={m}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
            >
              {m}
            </span>
          ))}
        </div>
      </div>
    </Layout>
  );
}
