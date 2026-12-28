const TONES = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200/80',
};

export function mapStatusTone(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'paid' || s === 'completed' || s === 'valid' || s === 'sent') return 'emerald';
  if (s === 'partial' || s === 'in progress' || s === 'expiring' || s === 'preview') return 'amber';
  if (s === 'pending' || s === 'not completed' || s === 'unpaid' || s === 'expired' || s === 'failed')
    return 'rose';
  return 'slate';
}

export default function StatusBadge({ label, tone, className = '' }) {
  const resolved = tone || mapStatusTone(label);
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        TONES[resolved] || TONES.slate
      } ${className}`}
    >
      {label}
    </span>
  );
}
