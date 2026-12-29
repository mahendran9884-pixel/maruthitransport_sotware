export const MATERIAL_OPTIONS = [
  'Rupis',
  'Savudu',
  'M Sand',
  'P Sand',
  'Gravel',
  'Blue Metals',
  'Hot Milling',
  'Kalava Thul',
];

export const EXPENSE_TYPES = ['Tyre Puncture', 'Diesel', 'Loading', 'Food', 'Other'];

export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card'];

export const PAYMENT_STATUSES = ['Paid', 'Partial', 'Pending'];

export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed', 'Not Completed'];

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dtStr) {
  if (!dtStr) return '—';
  const normalized = String(dtStr).replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dtStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getDocStatus(expiryDate) {
  if (!expiryDate) return { label: 'Not Set', tone: 'slate', days: null };
  const target = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return { label: 'Invalid', tone: 'slate', days: null };
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  if (days < 0) return { label: `Expired (${Math.abs(days)}d)`, tone: 'rose', days };
  if (days <= 30) return { label: `${days}d left`, tone: 'amber', days };
  return { label: 'Valid', tone: 'emerald', days };
}

export function shiftWeekISO(weekStartStr, deltaWeeks) {
  const d = weekStartStr ? new Date(`${weekStartStr}T00:00:00`) : new Date();
  d.setDate(d.getDate() + deltaWeeks * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function exportToCsv(filename, rows, columns) {
  const escapeCell = (val) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => escapeCell(r[c.key])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
