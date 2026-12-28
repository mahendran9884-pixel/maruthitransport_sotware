import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Truck, CheckCircle2 } from 'lucide-react';
import Layout from '../../components/Layout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import { formatDate, formatINR, MATERIAL_OPTIONS, ORDER_STATUSES, todayISO } from '../../utils';

const EMPTY_FORM = {
  client_id: '',
  client_name: '',
  client_phone: '',
  site: '',
  address: '',
  order_date: todayISO(),
  material: 'M Sand',
  vehicle_id: '',
  driver_id: '',
  load_count: '1',
  amount_per_load: '',
  total_amount: '',
  status: 'Pending',
  notes: '',
};

export default function OrdersPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orders, setOrders] = useState([]);
  const [clients, setClients] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    try {
      setLoading(true);
      const [ordersData, clientsData, vehiclesData, driversData] = await Promise.all([
        apiFetch('/api/orders'),
        apiFetch('/api/clients'),
        apiFetch('/api/vehicles'),
        apiFetch('/api/drivers'),
      ]);
      setOrders(ordersData);
      setClients(clientsData);
      setVehicles(vehiclesData);
      setDrivers(driversData);

      // Handle quick-create from Home -> Client
      const preClientId = searchParams.get('clientId');
      if (preClientId) {
        const c = clientsData.find((x) => String(x.id) === String(preClientId));
        if (c) {
          setEditingId(null);
          setForm({
            ...EMPTY_FORM,
            order_date: todayISO(),
            client_id: String(c.id),
            client_name: c.name,
            client_phone: c.phone || '',
            site: c.site || '',
            material: c.material || 'M Sand',
            amount_per_load: c.amount_per_load ? String(c.amount_per_load) : '',
            total_amount: c.amount_per_load ? String(c.amount_per_load) : '',
          });
          setModalOpen(true);
          setSearchParams({}, { replace: true });
        }
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openAdd() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, order_date: todayISO() });
    setModalOpen(true);
  }

  function openEdit(o) {
    setEditingId(o.id);
    setForm({
      client_id: o.client_id ? String(o.client_id) : '',
      client_name: o.client_name || '',
      client_phone: o.client_phone || '',
      site: o.site || '',
      address: o.address || '',
      order_date: o.order_date || todayISO(),
      material: o.material || 'M Sand',
      vehicle_id: o.vehicle_id ? String(o.vehicle_id) : '',
      driver_id: o.driver_id ? String(o.driver_id) : '',
      load_count: String(o.load_count || 1),
      amount_per_load: o.amount_per_load ? String(o.amount_per_load) : '',
      total_amount: o.total_amount ? String(o.total_amount) : '',
      status: o.status || 'Pending',
      notes: o.notes || '',
    });
    setModalOpen(true);
  }

  function handleClientSelect(clientId) {
    const c = clients.find((x) => String(x.id) === String(clientId));
    if (!c) {
      setForm((prev) => ({ ...prev, client_id: '' }));
      return;
    }
    setForm((prev) => {
      const loads = Number(prev.load_count) || 1;
      const rate = Number(c.amount_per_load) || Number(prev.amount_per_load) || 0;
      return {
        ...prev,
        client_id: String(c.id),
        client_name: c.name,
        client_phone: c.phone || prev.client_phone,
        site: c.site || prev.site,
        material: c.material || prev.material,
        amount_per_load: rate ? String(rate) : '',
        total_amount: rate ? String(loads * rate) : '',
      };
    });
  }

  // Key Workflow: selecting vehicle_no auto-assigns the driver assigned to that vehicle!
  function handleVehicleSelect(vehicleId) {
    const v = vehicles.find((x) => String(x.id) === String(vehicleId));
    setForm((prev) => ({
      ...prev,
      vehicle_id: vehicleId,
      driver_id: v?.driver_id ? String(v.driver_id) : '',
    }));
  }

  function updateField(field, val) {
    setForm((prev) => {
      const next = { ...prev, [field]: val };
      if (field === 'load_count' || field === 'amount_per_load') {
        const loads = Number(field === 'load_count' ? val : next.load_count) || 0;
        const rate = Number(field === 'amount_per_load' ? val : next.amount_per_load) || 0;
        next.total_amount = loads > 0 && rate > 0 ? String(loads * rate) : '';
      }
      return next;
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/orders/${editingId}`, { method: 'PUT', body: form });
        toast.success('Order updated.');
      } else {
        const created = await apiFetch('/api/orders', { method: 'POST', body: form });
        toast.success(
          created.driver_name
            ? `Order ${created.order_code} assigned to ${created.driver_name} (${created.vehicle_no}).`
            : `Order ${created.order_code} created.`
        );
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCompleteLoad(order) {
    try {
      const res = await apiFetch(`/api/orders/${order.id}/complete-load`, { method: 'POST' });
      toast.success(
        `Load ${res.order.completed_loads}/${res.order.load_count} marked complete (+₹500 driver salary).`
      );
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDelete(o) {
    if (!window.confirm(`Delete order ${o.order_code}?`)) return;
    try {
      await apiFetch(`/api/orders/${o.id}`, { method: 'DELETE' });
      toast.success('Order deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'All') {
      if (statusFilter === 'Not Completed' && o.status === 'Completed') return false;
      if (statusFilter !== 'Not Completed' && o.status !== statusFilter) return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.order_code.toLowerCase().includes(q) ||
      o.client_name.toLowerCase().includes(q) ||
      o.site.toLowerCase().includes(q) ||
      o.vehicle_no.toLowerCase().includes(q) ||
      o.driver_name.toLowerCase().includes(q) ||
      o.material.toLowerCase().includes(q)
    );
  });

  const selectedVehicle = vehicles.find((v) => String(v.id) === String(form.vehicle_id));

  return (
    <Layout
      title="Orders"
      subtitle="Assign client loads to vehicles — orders automatically route to the assigned driver"
      actions={
        <button onClick={openAdd} className="btn-primary">
          <Plus className="h-4 w-4" />
          Create Order
        </button>
      }
    >
      {/* Filters */}
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, client, vehicle, driver..."
            className="input-field py-2 pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Pending', 'In Progress', 'Completed', 'Not Completed'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Order ID</th>
                <th className="table-th">Client</th>
                <th className="table-th">Site &amp; Address</th>
                <th className="table-th">Material</th>
                <th className="table-th">Vehicle &amp; Driver</th>
                <th className="table-th">Loads</th>
                <th className="table-th">Total Amount</th>
                <th className="table-th">Status</th>
                <th className="table-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-400">
                    Loading orders...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-400">
                    No orders match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => {
                  const pct = o.load_count > 0 ? Math.round((o.completed_loads / o.load_count) * 100) : 0;
                  return (
                    <tr key={o.id} className="hover:bg-slate-50/70">
                      <td className="table-td">
                        <div className="font-bold text-slate-900">{o.order_code}</div>
                        <div className="text-xs text-slate-400">{formatDate(o.order_date)}</div>
                      </td>
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{o.client_name}</div>
                        <div className="text-xs text-slate-400">{o.client_phone || '—'}</div>
                      </td>
                      <td className="table-td max-w-[220px]">
                        <div className="truncate font-medium text-slate-800">{o.site || '—'}</div>
                        <div className="truncate text-xs text-slate-400">{o.address || '—'}</div>
                      </td>
                      <td className="table-td">
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                          {o.material || '—'}
                        </span>
                      </td>
                      <td className="table-td">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <Truck className="h-3.5 w-3.5 text-amber-600" />
                          {o.vehicle_no || '—'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {o.driver_name || 'No driver assigned'}
                        </div>
                      </td>
                      <td className="table-td">
                        <div className="tabular-nums text-xs font-bold text-slate-800">
                          {o.completed_loads} / {o.load_count}
                        </div>
                        <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="table-td">
                        <div className="tabular-nums font-bold text-slate-900">
                          {formatINR(o.total_amount)}
                        </div>
                        <div className="tabular-nums text-xs text-slate-400">
                          {formatINR(o.amount_per_load)}/load
                        </div>
                      </td>
                      <td className="table-td">
                        <StatusBadge label={o.status} />
                      </td>
                      <td className="table-td">
                        <div className="flex items-center justify-end gap-1.5">
                          {o.completed_loads < o.load_count && (
                            <button
                              onClick={() => handleCompleteLoad(o)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 transition hover:bg-emerald-100"
                              title="Mark 1 load completed (+₹500 driver pay)"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => openEdit(o)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100"
                            title="Edit order"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(o)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 transition hover:bg-rose-50"
                            title="Delete order"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Order' : 'Create New Order'}
        subtitle="Select a client from Home and a Vehicle No — the assigned driver receives this order automatically."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Client Selection from Home */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <label className="label-text">Select Client (from Home → Clients)</label>
            <select
              value={form.client_id}
              onChange={(e) => handleClientSelect(e.target.value)}
              className="input-field"
            >
              <option value="">— Select existing client or type below —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.site || 'No site'} ({c.material || 'Any'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Client Name *</label>
              <input
                type="text"
                required
                value={form.client_name}
                onChange={(e) => updateField('client_name', e.target.value)}
                placeholder="Client name"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Client Number</label>
              <input
                type="text"
                value={form.client_phone}
                onChange={(e) => updateField('client_phone', e.target.value)}
                placeholder="Phone number"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Site</label>
              <input
                type="text"
                value={form.site}
                onChange={(e) => updateField('site', e.target.value)}
                placeholder="Site name"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Date</label>
              <input
                type="date"
                value={form.order_date}
                onChange={(e) => updateField('order_date', e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Delivery Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="Full unloading site address"
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Material</label>
              <input
                list="order-materials"
                value={form.material}
                onChange={(e) => updateField('material', e.target.value)}
                className="input-field"
                placeholder="Select material"
              />
              <datalist id="order-materials">
                {MATERIAL_OPTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label-text">Vehicle No</label>
              <select
                value={form.vehicle_id}
                onChange={(e) => handleVehicleSelect(e.target.value)}
                className="input-field"
              >
                <option value="">— Select vehicle —</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicle_no} {v.driver_name ? `(${v.driver_name})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Assigned Driver</label>
              <select
                value={form.driver_id}
                onChange={(e) => updateField('driver_id', e.target.value)}
                className="input-field"
              >
                <option value="">— Auto from vehicle —</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.vehicle_no ? `(${d.vehicle_no})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedVehicle && selectedVehicle.driver_name && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
              Auto-routed: Order assigned to <strong>{selectedVehicle.vehicle_no}</strong> will
              appear directly in <strong>{selectedVehicle.driver_name}</strong>&apos;s Driver Portal
              (₹500 earned per completed load).
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Total Load (Count)</label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={form.load_count}
                onChange={(e) => updateField('load_count', e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-text">Amount per Load (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.amount_per_load}
                onChange={(e) => updateField('amount_per_load', e.target.value)}
                placeholder="0"
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-text">Total Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.total_amount}
                onChange={(e) => updateField('total_amount', e.target.value)}
                placeholder="Auto"
                className="input-field tabular-nums font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {editingId && (
              <div>
                <label className="label-text">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => updateField('status', e.target.value)}
                  className="input-field"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={editingId ? '' : 'sm:col-span-2'}>
              <label className="label-text">Notes / Instructions</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Gate number, unloading instructions..."
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingId ? 'Update Order' : 'Create & Assign Order'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
