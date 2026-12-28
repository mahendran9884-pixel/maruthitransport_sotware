import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Fuel, Wrench, Package, Utensils, Receipt } from 'lucide-react';
import Layout from '../../components/Layout';
import Modal from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import { EXPENSE_TYPES, formatDate, formatINR, todayISO } from '../../utils';

const EMPTY_FORM = {
  expense_type: 'Diesel',
  amount: '',
  expense_date: todayISO(),
  vehicle_id: '',
  driver_id: '',
  notes: '',
};

function getTypeIcon(type) {
  const t = String(type || '').toLowerCase();
  if (t.includes('diesel') || t.includes('fuel')) return Fuel;
  if (t.includes('tyre') || t.includes('puncture')) return Wrench;
  if (t.includes('load')) return Package;
  if (t.includes('food')) return Utensils;
  return Receipt;
}

export default function ExpensesPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [byType, setByType] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    try {
      setLoading(true);
      const [expData, vData, dData] = await Promise.all([
        apiFetch('/api/expenses'),
        apiFetch('/api/vehicles'),
        apiFetch('/api/drivers'),
      ]);
      setRows(expData.rows);
      setTotal(expData.total);
      setByType(expData.byType);
      setVehicles(vData);
      setDrivers(dData);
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
    setForm({ ...EMPTY_FORM, expense_date: todayISO() });
    setModalOpen(true);
  }

  function openEdit(r) {
    setEditingId(r.id);
    setForm({
      expense_type: r.expense_type || 'Diesel',
      amount: String(r.amount || ''),
      expense_date: r.expense_date || todayISO(),
      vehicle_id: r.vehicle_id ? String(r.vehicle_id) : '',
      driver_id: r.driver_id ? String(r.driver_id) : '',
      notes: r.notes || '',
    });
    setModalOpen(true);
  }

  function handleVehiclePick(vehicleId) {
    const v = vehicles.find((x) => String(x.id) === String(vehicleId));
    setForm((p) => ({
      ...p,
      vehicle_id: vehicleId,
      driver_id: v?.driver_id ? String(v.driver_id) : p.driver_id,
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/expenses/${editingId}`, { method: 'PUT', body: form });
        toast.success('Expense updated.');
      } else {
        await apiFetch('/api/expenses', { method: 'POST', body: form });
        toast.success('Expense added.');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(r) {
    if (!window.confirm(`Delete ${r.expense_type} expense of ${formatINR(r.amount)}?`)) return;
    try {
      await apiFetch(`/api/expenses/${r.id}`, { method: 'DELETE' });
      toast.success('Expense deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const filtered = rows.filter((r) => {
    if (typeFilter !== 'All' && r.expense_type.toLowerCase() !== typeFilter.toLowerCase()) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.expense_type.toLowerCase().includes(q) ||
      r.vehicle_no.toLowerCase().includes(q) ||
      r.driver_name.toLowerCase().includes(q) ||
      r.notes.toLowerCase().includes(q)
    );
  });

  const filteredTotal = filtered.reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <Layout
      title="Expenses"
      subtitle="Log tyre puncture, diesel, loading, food & other vehicle expenses"
      actions={
        <button onClick={openAdd} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Expense
        </button>
      }
    >
      {/* Category Summary Cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="card border-slate-300 bg-slate-900 px-4 py-3 text-white">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Total Operating
          </div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-amber-400">
            {formatINR(total)}
          </div>
        </div>
        {['Diesel', 'Tyre Puncture', 'Loading', 'Food'].map((cat) => {
          const item = byType.find((b) => b.expense_type.toLowerCase() === cat.toLowerCase());
          const Icon = getTypeIcon(cat);
          return (
            <div key={cat} className="card px-4 py-3">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
                <span>{cat}</span>
                <Icon className="h-3.5 w-3.5 text-amber-600" />
              </div>
              <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
                {formatINR(item?.amount || 0)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search type, vehicle no, driver or notes..."
            className="input-field py-2 pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Tyre Puncture', 'Diesel', 'Loading', 'Food'].map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                typeFilter === t
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Type</th>
                <th className="table-th">Amount</th>
                <th className="table-th">Date</th>
                <th className="table-th">Vehicle No</th>
                <th className="table-th">Driver Name</th>
                <th className="table-th">Notes</th>
                <th className="table-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    Loading expenses...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">
                    No expenses recorded.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const Icon = getTypeIcon(r.expense_type);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="table-td">
                        <span className="inline-flex items-center gap-2 font-bold text-slate-900">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          {r.expense_type}
                        </span>
                      </td>
                      <td className="table-td tabular-nums font-extrabold text-rose-600">
                        {formatINR(r.amount)}
                      </td>
                      <td className="table-td text-xs text-slate-500">
                        {formatDate(r.expense_date)}
                      </td>
                      <td className="table-td font-semibold text-slate-800">
                        {r.vehicle_no || '—'}
                      </td>
                      <td className="table-td text-slate-700">{r.driver_name || '—'}</td>
                      <td className="table-td max-w-[240px] truncate text-xs text-slate-500">
                        {r.notes || '—'}
                      </td>
                      <td className="table-td">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEdit(r)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(r)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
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
            {filtered.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50">
                  <td className="px-4 py-3 text-xs font-bold uppercase text-slate-500">
                    Filtered Total ({filtered.length} entries)
                  </td>
                  <td className="tabular-nums px-4 py-3 text-sm font-extrabold text-rose-700">
                    {formatINR(filteredTotal)}
                  </td>
                  <td colSpan={5} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Expense' : 'Add Expense'}
        subtitle="Track Tyre Puncture, Diesel, Loading, Food or any custom expense."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Expense Type *</label>
              <input
                list="expense-type-presets"
                required
                value={form.expense_type}
                onChange={(e) => setForm((p) => ({ ...p, expense_type: e.target.value }))}
                placeholder="Diesel, Tyre Puncture..."
                className="input-field"
              />
              <datalist id="expense-type-presets">
                {EXPENSE_TYPES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label-text">Amount (₹) *</label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                placeholder="0"
                className="input-field tabular-nums font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Date</label>
              <input
                type="date"
                value={form.expense_date}
                onChange={(e) => setForm((p) => ({ ...p, expense_date: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Vehicle No</label>
              <select
                value={form.vehicle_id}
                onChange={(e) => handleVehiclePick(e.target.value)}
                className="input-field"
              >
                <option value="">— Select vehicle —</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicle_no}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Driver Name</label>
              <select
                value={form.driver_id}
                onChange={(e) => setForm((p) => ({ ...p, driver_id: e.target.value }))}
                className="input-field"
              >
                <option value="">— Select driver —</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Pump location, repair shop, quarry loader..."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingId ? 'Update Expense' : 'Save Expense'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
