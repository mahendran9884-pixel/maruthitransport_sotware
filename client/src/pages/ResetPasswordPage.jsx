import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Truck, Lock, CheckCircle2, ArrowLeft } from 'lucide-react';
import { apiFetch } from '../api';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (newPassword.length < 12) {
      return setError('Password must be at least 12 characters.');
    }
    if (newPassword !== confirmPassword) {
      return setError('Passwords do not match.');
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
      });
      setDone(res);
    } catch (err) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-amber-400 shadow">
            <Truck className="h-6 w-6" />
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-wide text-slate-900">
              MARUTHI TRANSPORT
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-600">
              Password Recovery
            </div>
          </div>
        </div>

        <div className="card p-6 sm:p-7">
          {!token ? (
            <div className="space-y-4 text-center">
              <p className="text-sm font-medium text-rose-600">
                Missing reset token. Please request a new password reset link from the login page.
              </p>
              <Link to="/login" className="btn-primary w-full">
                Back to Login
              </Link>
            </div>
          ) : done ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-extrabold text-slate-900">Password Updated!</h1>
              <p className="text-sm text-slate-600">
                Your password for <strong>{done.username}</strong> has been reset successfully.
              </p>
              <button onClick={() => navigate('/login')} className="btn-primary w-full">
                Sign In Now
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">Set a new password</h1>
                <p className="mt-1 text-xs text-slate-500">
                  Choose a strong password with at least 12 characters.
                </p>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label className="label-text">New Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={12}
                    placeholder="Minimum 12 characters"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="label-text">Confirm New Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? 'Resetting...' : 'Reset Password'}
              </button>

              <Link
                to="/login"
                className="flex items-center justify-center gap-1.5 pt-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Login
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
