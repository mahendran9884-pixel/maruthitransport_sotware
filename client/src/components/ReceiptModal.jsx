import { Printer, Truck } from 'lucide-react';
import Modal from './Modal';
import StatusBadge from './StatusBadge';
import { formatDate, formatINR } from '../utils';

export default function ReceiptModal({ payment, onClose }) {
  if (!payment) return null;
  const balance = Math.max(0, Number(payment.total_amount || 0) - Number(payment.amount_paid || 0));

  function handlePrint() {
    window.requestAnimationFrame(() => window.print());
  }

  return (
    <Modal open={Boolean(payment)} onClose={onClose} title="Payment Receipt" maxWidth="max-w-lg">
      <div id="print-area" className="receipt-print rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-amber-400">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold tracking-wide text-slate-900">
                MARUTHI TRANSPORT
              </div>
              <div className="text-xs text-slate-500">Official Payment Receipt</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-slate-500">Receipt #{payment.id}</div>
            <div className="text-xs text-slate-500">{formatDate(payment.payment_date)}</div>
          </div>
        </div>

        <div className="receipt-grid mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Client Name
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">{payment.client_name}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Phone Number
            </div>
            <div className="mt-0.5 font-medium text-slate-700">{payment.phone || '—'}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Site
            </div>
            <div className="mt-0.5 font-medium text-slate-700">{payment.site || '—'}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Payment Mode
            </div>
            <div className="mt-0.5 font-medium text-slate-700">{payment.payment_mode}</div>
          </div>
          {payment.order_code && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Order Reference
              </div>
              <div className="mt-0.5 font-semibold text-amber-700">{payment.order_code}</div>
            </div>
          )}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Status
            </div>
            <div className="mt-1">
              <StatusBadge label={payment.payment_status} />
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Total Amount</span>
            <span className="tabular-nums font-semibold text-slate-900">
              {formatINR(payment.total_amount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Amount Paid</span>
            <span className="tabular-nums font-bold text-emerald-700">
              {formatINR(payment.amount_paid)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2">
            <span className="font-semibold text-slate-800">Balance Due</span>
            <span className="tabular-nums font-extrabold text-rose-600">{formatINR(balance)}</span>
          </div>
        </div>

        {payment.notes && (
          <div className="mt-4 text-xs text-slate-500">
            <span className="font-semibold text-slate-600">Notes:</span> {payment.notes}
          </div>
        )}
      </div>

      <div className="no-print mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="btn-secondary">
          Close
        </button>
        <button onClick={handlePrint} className="btn-dark">
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
      </div>
    </Modal>
  );
}
