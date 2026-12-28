import { useEffect, useState } from 'react';
import { Mail, Lock, ExternalLink, Save, ShieldCheck } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../api';
import { formatDateTime } from '../../utils';

export default function SettingsPage() {
  const toast = useToast();
  const { refreshUser } = useAuth();

  const [smtpForm, setSmtpForm] = useState({
    smtp_host: '',
    smtp_port: '587',
    smtp_secure: false,
    smtp_user: '',
    smtp_pass: '',
    smtp_from: 'Maruthi Transport <no-reply@maruthitransport.com>',
    admin_email: '',
  });
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [smtpManagedByEnvironment, setSmtpManagedByEnvironment] = useState(false);
  const [outbox, setOutbox] = useState([]);
  const [savingSmtp, setSavingSmtp] = useState(false);

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPw, setSavingPw] = useState(false);

  async function load() {
    try {
      const res = await apiFetch('/api/auth/settings');
      setSmtpConfigured(res.smtp.configured);
      setHasPassword(res.smtp.hasPassword);
      setSmtpManagedByEnvironment(Boolean(res.smtp.managedByEnvironment));
      setSmtpForm({
        smtp_host: res.smtp.host || '',
        smtp_port: String(res.smtp.port || 587),
        smtp_secure: Boolean(res.smtp.secure),
        smtp_user: res.smtp.user || '',
        smtp_pass: '',
        smtp_from: res.smtp.from || '',
        admin_email: res.adminEmail || '',
      });
      setOutbox(res.outbox || []);
    } catch (err) {
      toast.error(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveSettings(e) {
    e.preventDefault();
    setSavingSmtp(true);
    try {
      const res = await apiFetch('/api/auth/settings', { method: 'PUT', body: smtpForm });
      toast.success(res.message);
      await refreshUser();
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSmtp(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      return toast.error('New passwords do not match.');
    }
    setSavingPw(true);
    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: {
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        },
      });
      toast.success(res.message);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <Layout
      title="Settings"
      subtitle="Configure SMTP email delivery for Forgot Password reset links & manage admin security"
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* SMTP Settings */}
        <form onSubmit={saveSettings} className="card space-y-4 p-6 xl:col-span-7">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Email / SMTP Configuration</h2>
                <p className="text-xs text-slate-500">
                  Used to send Forgot Password reset links to registered emails.
                </p>
              </div>
            </div>
            <StatusBadge
              label={smtpConfigured ? 'SMTP Active' : 'Local Outbox Mode'}
              tone={smtpConfigured ? 'emerald' : 'amber'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {smtpManagedByEnvironment && (
              <p className="sm:col-span-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
                Production SMTP is managed through your hosting provider’s private environment settings.
              </p>
            )}
            <div className="sm:col-span-2">
              <label className="label-text">Admin Registered Email</label>
              <input
                type="email"
                value={smtpForm.admin_email}
                onChange={(e) => setSmtpForm((p) => ({ ...p, admin_email: e.target.value }))}
                placeholder="admin@maruthitransport.com"
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text">SMTP Host</label>
              <input
                type="text"
                value={smtpForm.smtp_host}
                disabled={smtpManagedByEnvironment}
                onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_host: e.target.value }))}
                placeholder="smtp.gmail.com"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">SMTP Port</label>
              <input
                type="number"
                value={smtpForm.smtp_port}
                disabled={smtpManagedByEnvironment}
                onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_port: e.target.value }))}
                placeholder="587"
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text">SMTP Username</label>
              <input
                type="text"
                value={smtpForm.smtp_user}
                disabled={smtpManagedByEnvironment}
                onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_user: e.target.value }))}
                placeholder="you@gmail.com"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">
                SMTP App Password {hasPassword ? '(saved)' : ''}
              </label>
              <input
                type="password"
                value={smtpForm.smtp_pass}
                disabled={smtpManagedByEnvironment}
                onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_pass: e.target.value }))}
                placeholder={hasPassword ? 'Leave blank to keep existing' : 'Gmail App Password'}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="label-text">From Address</label>
              <input
                type="text"
                value={smtpForm.smtp_from}
                disabled={smtpManagedByEnvironment}
                onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_from: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={smtpForm.smtp_secure}
              disabled={smtpManagedByEnvironment}
              onChange={(e) => setSmtpForm((p) => ({ ...p, smtp_secure: e.target.checked }))}
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            Use SSL/TLS (check this for port 465; leave unchecked for port 587 STARTTLS)
          </label>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button type="submit" disabled={savingSmtp} className="btn-primary">
              <Save className="h-4 w-4" />
              {savingSmtp ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form onSubmit={savePassword} className="card space-y-4 p-6 xl:col-span-5">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Change Admin Password</h2>
              <p className="text-xs text-slate-500">Update your current sign-in password.</p>
            </div>
          </div>

          <div>
            <label className="label-text">Current Password</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">New Password</label>
            <input
              type="password"
              required
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              minLength={12}
              placeholder="Minimum 12 characters"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Confirm New Password</label>
            <input
              type="password"
              required
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              className="input-field"
            />
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button type="submit" disabled={savingPw} className="btn-dark">
              <ShieldCheck className="h-4 w-4" />
              {savingPw ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Password Reset Email Outbox */}
      <div className="card mt-6 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Password Reset Email Outbox</h2>
          <p className="text-xs text-slate-500">
            Recent password reset emails sent or generated for testing.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Time</th>
                <th className="table-th">Username</th>
                <th className="table-th">To Email</th>
                <th className="table-th">Mode</th>
                <th className="table-th">Status</th>
                <th className="table-th text-right">Link</th>
              </tr>
            </thead>
            <tbody>
              {outbox.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">
                    No password reset emails generated yet.
                  </td>
                </tr>
              ) : (
                outbox.map((m) => (
                  <tr key={m.id}>
                    <td className="table-td text-xs text-slate-500">
                      {formatDateTime(m.created_at)}
                    </td>
                    <td className="table-td font-bold text-slate-900">{m.username}</td>
                    <td className="table-td text-slate-700">{m.to_email}</td>
                    <td className="table-td uppercase text-xs font-semibold text-slate-500">
                      {m.delivery_mode}
                    </td>
                    <td className="table-td">
                      <StatusBadge label={m.status} />
                      {m.error && <div className="mt-1 text-[11px] text-rose-600">{m.error}</div>}
                    </td>
                    <td className="table-td text-right">
                      {m.reset_url && (
                        <a
                          href={m.reset_url}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                        >
                          Open link
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
