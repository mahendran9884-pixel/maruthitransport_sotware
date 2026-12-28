import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, Lock, User, Mail, ArrowRight, Eye, EyeOff, CheckCircle2, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot Password state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotResult, setForgotResult] = useState(null);
  const [forgotError, setForgotError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(username.trim(), password);
      toast.success(`Welcome back, ${user.name}!`);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else navigate('/driver/orders');
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    setForgotError('');
    setForgotResult(null);
    setForgotLoading(true);
    try {
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: { username: forgotUsername.trim() },
      });
      setForgotResult(res);
    } catch (err) {
      setForgotError(err.message || 'Could not process reset request.');
    } finally {
      setForgotLoading(false);
    }
  }

  function fillDemo(u, p) {
    setUsername(u);
    setPassword(p);
    setError('');
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-slate-900 px-8 py-10 text-white lg:w-[46%] lg:px-14 lg:py-14">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-orange-600/15 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg">
            <Truck className="h-7 w-7 stroke-[2.3]" />
          </div>
          <div>
            <div className="text-xl font-extrabold tracking-wide text-white">MARUTHI TRANSPORT</div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Fleet &amp; Logistics System
            </div>
          </div>
        </div>

        <div className="relative z-10 my-10 max-w-md lg:my-0">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Every truck, load, payment &amp; driver salary in one place.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Manage client sites, assign tipper orders by vehicle number, track fitness/insurance
            expiries, log diesel &amp; tyre expenses, and settle driver weekly salaries at ₹500 per
            completed load.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3 text-xs">
            {[
              { label: 'Client Orders', desc: 'Auto vehicle-to-driver routing' },
              { label: 'Live Driver App', desc: 'Slide to complete ₹500/load' },
              { label: 'Fleet Alerts', desc: 'Fitness, Tax, Permit & Insurance' },
              { label: 'Profit Tracking', desc: 'Revenue, Expenses & Weekly Pay' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-800 bg-slate-800/50 p-3.5"
              >
                <div className="font-bold text-amber-400">{item.label}</div>
                <div className="mt-0.5 text-slate-400">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} Maruthi Transport Operations
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">
              Admin &amp; Driver Login
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
              Sign in to your account
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Enter your registered username or email and password.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-7">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="label-text">Username or Email</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin or ravi"
                  className="input-field pl-10"
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="label-text mb-0">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true);
                    setForgotUsername(username);
                    setForgotError('');
                    setForgotResult(null);
                  }}
                  className="text-xs font-semibold text-amber-700 hover:text-amber-800 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pl-10 pr-10"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick Demo Access
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('admin', 'admin123')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-amber-400 hover:bg-amber-50"
              >
                <div className="font-bold text-slate-900">Admin Login</div>
                <div className="text-slate-500">admin / admin123</div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('ravi', 'driver123')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-amber-400 hover:bg-amber-50"
              >
                <div className="font-bold text-slate-900">Driver Login</div>
                <div className="text-slate-500">ravi / driver123</div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Forgot Password"
        subtitle="We will send a password reset link to the email registered with your username."
        maxWidth="max-w-md"
      >
        {!forgotResult ? (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            {forgotError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {forgotError}
              </div>
            )}
            <div>
              <label className="label-text">Registered Username or Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={forgotUsername}
                  onChange={(e) => setForgotUsername(e.target.value)}
                  placeholder="e.g. admin or ravi"
                  className="input-field pl-10"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={forgotLoading} className="btn-primary">
                {forgotLoading ? 'Sending link...' : 'Send Reset Link'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <div className="font-bold">Reset Link Ready</div>
                <p className="mt-1 text-emerald-800">{forgotResult.message}</p>
              </div>
            </div>

            {forgotResult.previewResetUrl && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-amber-800">
                  Local Dev Preview Mode
                </div>
                <p className="mt-1 text-xs text-amber-900/80">
                  Configure SMTP under Admin Settings to email reset links externally. For instant
                  testing, open your reset link below:
                </p>
                <a
                  href={forgotResult.previewResetUrl}
                  className="btn-primary mt-3 w-full text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Reset Password Page
                </a>
              </div>
            )}

            <div className="flex justify-end">
              <button onClick={() => setForgotOpen(false)} className="btn-secondary">
                Back to Login
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
