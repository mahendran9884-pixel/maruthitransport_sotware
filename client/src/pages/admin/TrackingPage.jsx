import { useEffect, useState } from 'react';
import { Plus, Truck, Users, Pencil, Trash2, Phone, MapPin, ShieldCheck, KeyRound } from 'lucide-react';
import Layout from '../../components/Layout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { apiFetch } from '../../api';
import { formatDate, formatINR, getDocStatus } from '../../utils';

const EMPTY_VEHICLE = {
  vehicle_no: '',
  vehicle_model: '',
  fitness_expiry: '',
  pollution_expiry: '',
  tax_expiry: '',
  insurance_expiry: '',
  permit_expiry: '',
  driver_id: '',
};

const EMPTY_DRIVER = {
  name: '',
  license_no: '',
  phone: '',
  address: '',
  vehicle_id: '',
  username: '',
  email: '',
  password: '',
};

const DOC_FIELDS = [
  { key: 'fitness_expiry', label: 'Fitness' },
  { key: 'pollution_expiry', label: 'Pollution' },
  { key: 'tax_expiry', label: 'Tax' },
  { key: 'insurance_expiry', label: 'Insurance' },
  { key: 'permit_expiry', label: 'Permit' },
];

export default function TrackingPage() {
  const toast = useToast();
  const [tab, setTab] = useState('vehicles');
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Vehicle Modal
  const [vModalOpen, setVModalOpen] = useState(false);
  const [editingVId, setEditingVId] = useState(null);
  const [vForm, setVForm] = useState(EMPTY_VEHICLE);
  const [savingV, setSavingV] = useState(false);

  // Driver Modal
  const [dModalOpen, setDModalOpen] = useState(false);
  const [editingDId, setEditingDId] = useState(null);
  const [dForm, setDForm] = useState(EMPTY_DRIVER);
  const [savingD, setSavingD] = useState(false);

  async function loadAll() {
    try {
      setLoading(true);
      const [vData, dData] = await Promise.all([apiFetch('/api/vehicles'), apiFetch('/api/drivers')]);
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

  // Vehicle handlers
  function openAddVehicle() {
    setEditingVId(null);
    setVForm(EMPTY_VEHICLE);
    setVModalOpen(true);
  }
  function openEditVehicle(v) {
    setEditingVId(v.id);
    setVForm({
      vehicle_no: v.vehicle_no || '',
      vehicle_model: v.vehicle_model || '',
      fitness_expiry: v.fitness_expiry || '',
      pollution_expiry: v.pollution_expiry || '',
      tax_expiry: v.tax_expiry || '',
      insurance_expiry: v.insurance_expiry || '',
      permit_expiry: v.permit_expiry || '',
      driver_id: v.driver_id ? String(v.driver_id) : '',
    });
    setVModalOpen(true);
  }
  async function saveVehicle(e) {
    e.preventDefault();
    setSavingV(true);
    try {
      if (editingVId) {
        await apiFetch(`/api/vehicles/${editingVId}`, { method: 'PUT', body: vForm });
        toast.success('Vehicle updated.');
      } else {
        await apiFetch('/api/vehicles', { method: 'POST', body: vForm });
        toast.success('Vehicle added to fleet.');
      }
      setVModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingV(false);
    }
  }
  async function deleteVehicle(v) {
    if (!window.confirm(`Delete vehicle "${v.vehicle_no}"?`)) return;
    try {
      await apiFetch(`/api/vehicles/${v.id}`, { method: 'DELETE' });
      toast.success('Vehicle deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  // Driver handlers
  function openAddDriver() {
    setEditingDId(null);
    setDForm(EMPTY_DRIVER);
    setDModalOpen(true);
  }
  function openCreateDriverLogin(d) {
    openEditDriver(d);
  }
  function openEditDriver(d) {
    setEditingDId(d.id);
    setDForm({
      name: d.name || '',
      license_no: d.license_no || '',
      phone: d.phone || '',
      address: d.address || '',
      vehicle_id: d.vehicle_id ? String(d.vehicle_id) : '',
      username: d.username || '',
      email: d.email || '',
      password: '',
    });
    setDModalOpen(true);
  }
  async function saveDriver(e) {
    e.preventDefault();
    setSavingD(true);
    try {
      if (editingDId) {
        await apiFetch(`/api/drivers/${editingDId}`, { method: 'PUT', body: dForm });
        toast.success('Driver updated.');
      } else {
        await apiFetch('/api/drivers', { method: 'POST', body: dForm });
        toast.success('Driver added.');
      }
      setDModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingD(false);
    }
  }
  async function deleteDriver(d) {
    if (!window.confirm(`Delete driver "${d.name}" and their login account?`)) return;
    try {
      await apiFetch(`/api/drivers/${d.id}`, { method: 'DELETE' });
      toast.success('Driver deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <Layout
      title="Tracking — Vehicles & Drivers"
      subtitle="Manage tipper compliance documents (Fitness, Pollution, Tax, Insurance, Permit) & driver logins"
      actions={
        tab === 'vehicles' ? (
          <button onClick={openAddVehicle} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Vehicle
          </button>
        ) : (
          <button onClick={openAddDriver} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Driver
          </button>
        )
      }
    >
      {/* Tabs */}
      <div className="mb-5 inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        <button
          onClick={() => setTab('vehicles')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'vehicles' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Truck className="h-4 w-4" />
          Vehicles ({vehicles.length})
        </button>
        <button
          onClick={() => setTab('drivers')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'drivers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="h-4 w-4" />
          Drivers ({drivers.length})
        </button>
      </div>

      {/* Vehicles Grid */}
      {tab === 'vehicles' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {loading ? (
            <div className="card col-span-2 p-10 text-center text-sm text-slate-400">
              Loading vehicles...
            </div>
          ) : vehicles.length === 0 ? (
            <div className="card col-span-2 p-12 text-center text-sm text-slate-400">
              No vehicles added yet. Click <strong>Add Vehicle</strong> to register your first truck.
            </div>
          ) : (
            vehicles.map((v) => (
              <div key={v.id} className="card overflow-hidden">
                <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
                      <Truck className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold tracking-wide text-slate-900">
                        {v.vehicle_no}
                      </div>
                      <div className="text-xs text-slate-500">
                        {v.vehicle_model || 'Tipper Truck'} · Driver:{' '}
                        <span className="font-semibold text-slate-800">
                          {v.driver_name || 'Unassigned'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => openEditVehicle(v)}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                      title="Edit vehicle"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => deleteVehicle(v)}
                      className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete vehicle"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 p-5 sm:grid-cols-2">
                  {DOC_FIELDS.map((doc) => {
                    const st = getDocStatus(v[doc.key]);
                    return (
                      <div
                        key={doc.key}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/50 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-700">{doc.label}</div>
                          <div className="text-slate-400">{formatDate(v[doc.key])}</div>
                        </div>
                        <StatusBadge label={st.label} tone={st.tone} />
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-amber-50/40 px-3 py-2 text-xs">
                    <div>
                      <div className="font-bold text-slate-700">Trips / Expenses</div>
                      <div className="text-slate-500">{v.orders_count || 0} orders</div>
                    </div>
                    <span className="tabular-nums font-bold text-slate-900">
                      {formatINR(v.total_expenses)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Drivers Table */}
      {tab === 'drivers' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Driver Name</th>
                  <th className="table-th">License No</th>
                  <th className="table-th">Number</th>
                  <th className="table-th">Assigned Vehicle</th>
                  <th className="table-th">Login Account</th>
                  <th className="table-th">Loads</th>
                  <th className="table-th">Unpaid Pay</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">
                      Loading drivers...
                    </td>
                  </tr>
                ) : drivers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">
                      No drivers added yet. Click <strong>Add Driver</strong> to add your first driver.
                    </td>
                  </tr>
                ) : (
                  drivers.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="table-td">
                        <div className="font-bold text-slate-900">{d.name}</div>
                        {d.address && (
                          <div className="flex items-center gap-1 text-xs text-slate-400">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="max-w-[200px] truncate">{d.address}</span>
                          </div>
                        )}
                      </td>
                      <td className="table-td">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                          <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                          {d.license_no || '—'}
                        </span>
                      </td>
                      <td className="table-td">
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {d.phone || '—'}
                        </span>
                      </td>
                      <td className="table-td">
                        {d.vehicle_no ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                            <Truck className="h-3.5 w-3.5" />
                            {d.vehicle_no}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Not assigned</span>
                        )}
                      </td>
                      <td className="table-td">
                        {d.username ? (
                          <div className="text-xs">
                            <div className="inline-flex items-center gap-1 font-bold text-slate-800">
                              <KeyRound className="h-3 w-3 text-emerald-600" />
                              {d.username}
                            </div>
                            <div className="text-slate-400">{d.email}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No login</span>
                        )}
                      </td>
                      <td className="table-td tabular-nums font-bold text-slate-800">
                        {d.total_loads_completed || 0}
                      </td>
                      <td className="table-td tabular-nums font-bold text-rose-600">
                        {formatINR(d.unpaid_salary)}
                      </td>
                      <td className="table-td">
                        <div className="flex items-center justify-end gap-1.5">
                          {!d.username && (
                            <button
                              onClick={() => openCreateDriverLogin(d)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                              title="Create a driver portal login"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Create Login
                            </button>
                          )}
                          <button
                            onClick={() => openEditDriver(d)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Edit driver"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => deleteDriver(d)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Delete driver"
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
      )}

      {/* Add / Edit Vehicle Modal */}
      <Modal
        open={vModalOpen}
        onClose={() => setVModalOpen(false)}
        title={editingVId ? 'Edit Vehicle' : 'Add Vehicle'}
        subtitle="Track Fitness, Pollution, Tax, Insurance & Permit expiry dates."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveVehicle} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Vehicle No *</label>
              <input
                type="text"
                required
                value={vForm.vehicle_no}
                onChange={(e) => setVForm((p) => ({ ...p, vehicle_no: e.target.value }))}
                placeholder="TN 09 AB 1234"
                className="input-field uppercase"
              />
            </div>
            <div>
              <label className="label-text">Vehicle Model</label>
              <input
                type="text"
                value={vForm.vehicle_model}
                onChange={(e) => setVForm((p) => ({ ...p, vehicle_model: e.target.value }))}
                placeholder="Ashok Leyland 2820 Tipper"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Fitness Expiry</label>
              <input
                type="date"
                value={vForm.fitness_expiry}
                onChange={(e) => setVForm((p) => ({ ...p, fitness_expiry: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Pollution (PUC) Expiry</label>
              <input
                type="date"
                value={vForm.pollution_expiry}
                onChange={(e) => setVForm((p) => ({ ...p, pollution_expiry: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Tax Expiry</label>
              <input
                type="date"
                value={vForm.tax_expiry}
                onChange={(e) => setVForm((p) => ({ ...p, tax_expiry: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Insurance Expiry</label>
              <input
                type="date"
                value={vForm.insurance_expiry}
                onChange={(e) => setVForm((p) => ({ ...p, insurance_expiry: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Permit Expiry</label>
              <input
                type="date"
                value={vForm.permit_expiry}
                onChange={(e) => setVForm((p) => ({ ...p, permit_expiry: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Assigned Driver</label>
              <select
                value={vForm.driver_id}
                onChange={(e) => setVForm((p) => ({ ...p, driver_id: e.target.value }))}
                className="input-field"
              >
                <option value="">— None —</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setVModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingV} className="btn-primary">
              {savingV ? 'Saving...' : editingVId ? 'Update Vehicle' : 'Add Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Driver Modal */}
      <Modal
        open={dModalOpen}
        onClose={() => setDModalOpen(false)}
        title={editingDId ? 'Edit Driver' : 'Add Driver'}
        subtitle="Add driver details, assign a vehicle, and optionally create login credentials for the Driver Portal."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveDriver} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Driver Name *</label>
              <input
                type="text"
                required
                value={dForm.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setDForm((prev) => ({
                    ...prev,
                    name,
                    username:
                      !editingDId && !prev.username
                        ? name
                            .trim()
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '.')
                            .replace(/^\.+|\.+$/g, '')
                        : prev.username,
                  }));
                }}
                placeholder="Full name"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">License No</label>
              <input
                type="text"
                value={dForm.license_no}
                onChange={(e) => setDForm((p) => ({ ...p, license_no: e.target.value }))}
                placeholder="TN09-2020xxxxxx"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Phone Number</label>
              <input
                type="text"
                value={dForm.phone}
                onChange={(e) => setDForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="9840xxxxxx"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Assigned Vehicle No</label>
              <select
                value={dForm.vehicle_id}
                onChange={(e) => setDForm((p) => ({ ...p, vehicle_id: e.target.value }))}
                className="input-field"
              >
                <option value="">— None —</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicle_no} ({v.vehicle_model || 'Truck'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Address</label>
            <input
              type="text"
              value={dForm.address}
              onChange={(e) => setDForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="Residential address"
              className="input-field"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-600">
              Create Driver Portal Login
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="label-text">Username</label>
                <input
                  type="text"
                  value={dForm.username}
                  onChange={(e) => setDForm((p) => ({ ...p, username: e.target.value }))}
                  placeholder="e.g. murugan"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Email (for reset link)</label>
                <input
                  type="email"
                  value={dForm.email}
                  onChange={(e) => setDForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="driver@email.com"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">
                  {editingDId ? 'New Password (optional)' : 'Password'}
                </label>
                <input
                  type="password"
                  value={dForm.password}
                  onChange={(e) => setDForm((p) => ({ ...p, password: e.target.value }))}
                  minLength={12}
                  placeholder={editingDId ? 'Leave blank to keep' : 'Minimum 12 characters'}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => setDModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingD} className="btn-primary">
              {savingD ? 'Saving...' : editingDId ? 'Update Driver' : 'Add Driver'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
