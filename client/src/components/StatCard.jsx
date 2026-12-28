export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'amber' }) {
  const accentStyles = {
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    rose: 'bg-rose-50 text-rose-600 ring-rose-100',
    blue: 'bg-sky-50 text-sky-600 ring-sky-100',
    slate: 'bg-slate-100 text-slate-700 ring-slate-200',
    violet: 'bg-violet-50 text-violet-600 ring-violet-100',
  };

  return (
    <div className="card flex items-start justify-between gap-4 p-5 transition hover:border-slate-300/80">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        <p className="tabular-nums mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
          {value}
        </p>
        {subtitle && <p className="mt-1 text-xs font-medium text-slate-500">{subtitle}</p>}
      </div>
      {Icon && (
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${
            accentStyles[accent] || accentStyles.amber
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
