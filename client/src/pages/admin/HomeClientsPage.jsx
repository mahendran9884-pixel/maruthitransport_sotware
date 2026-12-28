import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Phone, MapPin, PackagePlus } from 'lucide-react';
import Layout from '../../components/Layout';
import Modal from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import { formatDate, formatINR, MATERIAL_OPTIONS, todayISO } from '../../utils';

const EMPTY_FORM = {
  name: '',
  phone: '',
  site: '',
  material: 'M Sand',
  total_loads: '',
  amount_per_load: '',
  total_amount: '',
  date: todayISO(),
  notes: '',
};

export default function HomeClientsPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load(q = '') {
    try {
      setLoading(true);
      const data = await apiFetch(`/api/clients${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setClients(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openAdd() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, date: todayISO() });
    setModalOpen(true);
  }

  function openEdit(c) {
    setEditingId(c.id);
    setForm({
      name: c.name || '',
      phone: c.phone || '',
      site: c.site || '',
      material: c.material || 'M Sand',
      total_loads: c.total_loads ?? '',
      amount_per_load: c.amount_per_load ?? '',
      total_amount: c.total_amount ?? '',
      date: c.date || todayISO(),
      notes: c.notes || '',
    });
    setModalOpen(true);
  }

  function updateField(field, val) {
    setForm((prev) => {
      const next = { ...prev, [field]: val };
      if (field === 'total_loads' || field === 'amount_per_load') {
        const loads = Number(field === 'total_loads' ? val : next.total_loads) || 0;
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
        await apiFetch(`/api/clients/${editingId}`, { method: 'PUT', body: form });
        toast.success('Client details updated.');
      } else {
        await apiFetch('/api/clients', { method: 'POST', body: form });
        toast.success('Client added to Home.');
      }
      setModalOpen(false);
      load(search);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c) {
    if (!window.confirm(`Delete client "${c.name}"?`)) return;
    try {
      await apiFetch(`/api/clients/${c.id}`, { method: 'DELETE' });
      toast.success('Client deleted.');
      load(search);
    } catch (err) {
      toast.error(err.message);
    }
  }

  const filtered = clients.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.site.toLowerCase().includes(q) ||
      c.material.toLowerCase().includes(q)
    );
  });

  const totals = filtered.reduce(
    (acc, c) => {
      acc.loads += Number(c.total_loads || 0);
      acc.amount += Number(c.total_amount || 0);
      acc.paid += Number(c.amount_paid_total || 0);
      return acc;
    },
    { loads: 0, amount: 0, paid: 0 }
  );

  return (
    <Layout
      title="Home — Client Details"
      subtitle="Manage client sites, materials, load counts, pricing & quick order creation"
      actions={
        <button onClick={openAdd} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Client
        </button>
      }
    >
      {/* Summary Strip */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Total Clients</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
            {filtered.length}
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Total Loads</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
            {totals.loads}
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Contract Value</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-amber-700">
            {formatINR(totals.amount)}
          </div>
        </div>
        <div className="card px-4 py-3">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Payments Received</div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-emerald-700">
            {formatINR(totals.paid)}
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="card mb-5 p-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client name, phone, site or material..."
            className="input-field py-2 pl-10"
          />
        </div>
      </div>

      {/* Clients Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Client Name</th>
                <th className="table-th">Number</th>
                <th className="table-th">Site</th>
                <th className="table-th">Material</th>
                <th className="table-th">Total Loads</th>
                <th className="table-th">Amount / Load</th>
                <th className="table-th">Total Amount</th>
                <th className="table-th">Date</th>
                <th className="table-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-400">
                    Loading clients...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-400">
                    No clients found. Click <strong>Add Client</strong> to create your first entry.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="table-td">
                      <div className="font-bold text-slate-900">{c.name}</div>
                      {c.notes && <div className="text-xs text-slate-400">{c.notes}</div>}
                    </td>
                    <td className="table-td">
                      <span className="inline-flex items-center gap-1.5 text-slate-700">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {c.phone || '—'}
                      </span>
                    </td>
                    <td className="table-td">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {c.site || '—'}
                      </span>
                    </td>
                    <td className="table-td">
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        {c.material || '—'}
                      </span>
                    </td>
                    <td className="table-td tabular-nums font-semibold">{c.total_loads}</td>
                    <td className="table-td tabular-nums">{formatINR(c.amount_per_load)}</td>
                    <td className="table-td tabular-nums font-bold text-slate-900">
                      {formatINR(c.total_amount)}
                    </td>
                    <td className="table-td text-xs text-slate-500">{formatDate(c.date)}</td>
                    <td className="table-td">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => navigate(`/admin/orders?clientId=${c.id}`)}
                          className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 transition hover:bg-amber-100"
                          title="Create Order for this client"
                        >
                          <PackagePlus className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(c)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100"
                          title="Edit client"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 transition hover:bg-rose-50"
                          title="Delete client"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Client Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Client Details' : 'Add Client Details'}
        subtitle="Total amount is auto-calculated from Total Loads × Amount per Load."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Client or builder name"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Number (Phone)</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="9840xxxxxx"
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
                placeholder="Site location"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Material</label>
              <input
                list="material-presets"
                value={form.material}
                onChange={(e) => updateField('material', e.target.value)}
                placeholder="Select or type material"
                className="input-field"
              />
              <datalist id="material-presets">
                {MATERIAL_OPTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Total Loads</label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.total_loads}
                onChange={(e) => updateField('total_loads', e.target.value)}
                placeholder="0"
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
            <div>
              <label className="label-text">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => updateField('date', e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Notes</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Optional notes"
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingId ? 'Update Client' : 'Save Client'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
