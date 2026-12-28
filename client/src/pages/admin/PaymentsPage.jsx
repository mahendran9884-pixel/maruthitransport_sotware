import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Printer } from 'lucide-react';
import Layout from '../../components/Layout';
import Modal from '../../components/Modal';
import ReceiptModal from '../../components/ReceiptModal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import { formatDate, formatINR, PAYMENT_MODES, PAYMENT_STATUSES, todayISO } from '../../utils';

const EMPTY_FORM = {
  client_id: '',
  order_id: '',
  client_name: '',
  phone: '',
  site: '',
  payment_mode: 'Cash',
  payment_status: 'Paid',
  amount_paid: '',
  total_amount: '',
  payment_date: todayISO(),
  notes: '',
};

export default function PaymentsPage() {
  const toast = useToast();

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ totalAmount: 0, totalPaid: 0, totalBalance: 0 });
  const [clients, setClients] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState(null);

  async function loadAll() {
    try {
      setLoading(true);
      const [payData, clientsData, ordersData] = await Promise.all([
        apiFetch('/api/payments'),
        apiFetch('/api/clients'),
        apiFetch('/api/orders'),
      ]);
      setRows(payData.rows);
      setSummary(payData.summary);
      setClients(clientsData);
      setOrders(ordersData);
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
    setForm({ ...EMPTY_FORM, payment_date: todayISO() });
    setModalOpen(true);
  }

  function openEdit(p) {
    setEditingId(p.id);
    setForm({
      client_id: p.client_id ? String(p.client_id) : '',
      order_id: p.order_id ? String(p.order_id) : '',
      client_name: p.client_name || '',
      phone: p.phone || '',
      site: p.site || '',
      payment_mode: p.payment_mode || 'Cash',
      payment_status: p.payment_status || 'Paid',
      amount_paid: String(p.amount_paid ?? ''),
      total_amount: String(p.total_amount ?? ''),
      payment_date: p.payment_date || todayISO(),
      notes: p.notes || '',
    });
    setModalOpen(true);
  }

  function handleClientPick(clientId) {
    const c = clients.find((x) => String(x.id) === String(clientId));
    if (!c) return setForm((p) => ({ ...p, client_id: '' }));
    setForm((p) => ({
      ...p,
      client_id: String(c.id),
      client_name: c.name,
      phone: c.phone || p.phone,
      site: c.site || p.site,
      total_amount: c.total_amount ? String(c.total_amount) : p.total_amount,
    }));
  }

  function handleOrderPick(orderId) {
    const o = orders.find((x) => String(x.id) === String(orderId));
    if (!o) return setForm((p) => ({ ...p, order_id: '' }));
    setForm((p) => ({
      ...p,
      order_id: String(o.id),
      client_id: o.client_id ? String(o.client_id) : p.client_id,
      client_name: o.client_name,
      phone: o.client_phone || p.phone,
      site: o.site || p.site,
      total_amount: String(o.total_amount || 0),
    }));
  }

  function updateAmount(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      const paid = Number(next.amount_paid) || 0;
      const total = Number(next.total_amount) || 0;
      if (total > 0 && paid >= total) next.payment_status = 'Paid';
      else if (paid > 0) next.payment_status = 'Partial';
      else next.payment_status = 'Pending';
      return next;
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/payments/${editingId}`, { method: 'PUT', body: form });
        toast.success('Payment updated.');
      } else {
        await apiFetch('/api/payments', { method: 'POST', body: form });
        toast.success('Payment recorded.');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p) {
    if (!window.confirm(`Delete payment record for "${p.client_name}"?`)) return;
    try {
      await apiFetch(`/api/payments/${p.id}`, { method: 'DELETE' });
      toast.success('Payment deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const filtered = rows.filter((r) => {
    if (statusFilter !== 'All' && r.payment_status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.client_name.toLowerCase().includes(q) ||
      r.site.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      r.payment_mode.toLowerCase().includes(q) ||
      (r.order_code || '').toLowerCase().includes(q)
    );
  });

  return (
    <Layout
      title="Payments"
      subtitle="Track client payments, modes, status, pending balances & print receipts"
      actions={
        <button onClick={openAdd} className="btn-primary">
          <Plus className="h-4 w-4" />
          Record Payment
        </button>
      }
    >
      {/* Totals Strip */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card px-5 py-4">
          <div className="text-xs font-semibold uppercase text-slate-400">Total Billed Amount</div>
          <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
            {formatINR(summary.totalAmount)}
          </div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-xs font-semibold uppercase text-slate-400">Amount Collected</div>
          <div className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-700">
            {formatINR(summary.totalPaid)}
          </div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-xs font-semibold uppercase text-slate-400">Balance Due</div>
          <div className="tabular-nums mt-1 text-2xl font-extrabold text-rose-600">
            {formatINR(summary.totalBalance)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, phone, site, mode or order..."
            className="input-field py-2 pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', ...PAYMENT_STATUSES].map((st) => (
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

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Name</th>
                <th className="table-th">Number</th>
                <th className="table-th">Site</th>
                <th className="table-th">Payment Mode</th>
                <th className="table-th">Status</th>
                <th className="table-th">Amount Paid</th>
                <th className="table-th">Total Amount</th>
                <th className="table-th">Balance</th>
                <th className="table-th">Date</th>
                <th className="table-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-slate-400">
                    Loading payments...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-400">
                    No payment records found.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const balance = Math.max(0, Number(p.total_amount || 0) - Number(p.amount_paid || 0));
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="table-td">
                        <div className="font-bold text-slate-900">{p.client_name}</div>
                        {p.order_code && (
                          <div className="text-xs font-medium text-amber-700">{p.order_code}</div>
                        )}
                      </td>
                      <td className="table-td text-slate-600">{p.phone || '—'}</td>
                      <td className="table-td text-slate-700">{p.site || '—'}</td>
                      <td className="table-td">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {p.payment_mode}
                        </span>
                      </td>
                      <td className="table-td">
                        <StatusBadge label={p.payment_status} />
                      </td>
                      <td className="table-td tabular-nums font-bold text-emerald-700">
                        {formatINR(p.amount_paid)}
                      </td>
                      <td className="table-td tabular-nums font-semibold text-slate-900">
                        {formatINR(p.total_amount)}
                      </td>
                      <td className="table-td tabular-nums font-bold text-rose-600">
                        {formatINR(balance)}
                      </td>
                      <td className="table-td text-xs text-slate-500">{formatDate(p.payment_date)}</td>
                      <td className="table-td">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setReceiptPayment(p)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Print receipt"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openEdit(p)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Edit payment"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Delete payment"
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

      {/* Add / Edit Payment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Payment' : 'Record Client Payment'}
        subtitle="Link to an Order or Client to auto-fill phone, site, and total amount."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
            <div>
              <label className="label-text">Link Order (optional)</label>
              <select
                value={form.order_id}
                onChange={(e) => handleOrderPick(e.target.value)}
                className="input-field"
              >
                <option value="">— None —</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.order_code} — {o.client_name} ({formatINR(o.total_amount)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Or Pick Client</label>
              <select
                value={form.client_id}
                onChange={(e) => handleClientPick(e.target.value)}
                className="input-field"
              >
                <option value="">— None —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.site || 'No site'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Client Name *</label>
              <input
                type="text"
                required
                value={form.client_name}
                onChange={(e) => setForm((p) => ({ ...p, client_name: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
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
                onChange={(e) => setForm((p) => ({ ...p, site: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Date Paid</label>
              <input
                type="date"
                value={form.payment_date}
                onChange={(e) => setForm((p) => ({ ...p, payment_date: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Total Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.total_amount}
                onChange={(e) => updateAmount('total_amount', e.target.value)}
                className="input-field tabular-nums font-semibold"
              />
            </div>
            <div>
              <label className="label-text">Amount Paid (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.amount_paid}
                onChange={(e) => updateAmount('amount_paid', e.target.value)}
                className="input-field tabular-nums font-bold text-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Payment Mode</label>
              <select
                value={form.payment_mode}
                onChange={(e) => setForm((p) => ({ ...p, payment_mode: e.target.value }))}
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
              <label className="label-text">Payment Status</label>
              <select
                value={form.payment_status}
                onChange={(e) => setForm((p) => ({ ...p, payment_status: e.target.value }))}
                className="input-field"
              >
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Notes / Reference No.</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="UPI transaction ID, NEFT ref, etc."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingId ? 'Update Payment' : 'Save Payment'}
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />
    </Layout>
  );
}
