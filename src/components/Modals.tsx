import React from 'react';
import { Printer, X } from 'lucide-react';
import { BLOSSOM_LOGO_DATA_URI } from '../assets/blossomLogo';
import type { CustomerBooking } from '../types/lodge';
import { BRANCH_INFO, formatINR, formatMaskedAadhaar } from '../utils/lodgeLogic';

interface ReceiptModalProps {
  booking: CustomerBooking | null;
  onClose: () => void;
}

export function ReceiptModal({ booking, onClose }: ReceiptModalProps) {
  if (!booking) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div
        id="receipt-print-area"
        className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <img
              src={BLOSSOM_LOGO_DATA_URI}
              alt="Blossom Inn Lodge"
              className="w-11 h-11 rounded-lg object-contain"
            />
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                BLOSSOM INN LODGE
              </h3>
              <p className="text-xs text-slate-500">
                {booking.branch} Branch · {BRANCH_INFO[booking.branch].phone}
              </p>
              <p className="text-[11px] text-slate-400">
                {BRANCH_INFO[booking.branch].address}
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-rose-800">{booking.receipt_no}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
          <div>
            <span className="text-slate-500">Guest: </span>
            <strong className="text-slate-900">{booking.name}</strong>
          </div>
          <div>
            <span className="text-slate-500">Mobile: </span>
            <strong className="font-mono text-slate-900">{booking.mobile}</strong>
          </div>
          <div>
            <span className="text-slate-500">Aadhaar: </span>
            <strong className="font-mono text-slate-900">
              {formatMaskedAadhaar(booking.aadhaar_last4)}
            </strong>
          </div>
          <div>
            <span className="text-slate-500">Room: </span>
            <strong className="font-mono text-slate-900">
              {booking.room} ({booking.guests}G)
            </strong>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500">Address: </span>
            <span className="text-slate-800">{booking.address}</span>
          </div>
          <div>
            <span className="text-slate-500">Check-In: </span>
            <span className="font-mono text-slate-800">{booking.check_in.replace('T', ' ')}</span>
          </div>
          <div>
            <span className="text-slate-500">Check-Out: </span>
            <span className="font-mono text-slate-800">{booking.check_out.replace('T', ' ')}</span>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
          <div className="font-bold text-slate-900">Payment Split Breakdown</div>
          <div className="flex justify-between">
            <span className="text-slate-600">OYO Paid</span>
            <span className="font-mono font-semibold">{formatINR(booking.oyo)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">UPI</span>
            <span className="font-mono font-semibold">{formatINR(booking.upi)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Cash</span>
            <span className="font-mono font-semibold">{formatINR(booking.cash)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">
              Other {booking.other_note ? `(${booking.other_note})` : ''}
            </span>
            <span className="font-mono font-semibold">{formatINR(booking.other)}</span>
          </div>
          <div className="flex justify-between pt-2.5 border-t border-slate-200 text-sm font-bold text-emerald-700">
            <span>TOTAL PAID</span>
            <span className="font-mono">{formatINR(booking.total)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 no-print">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9D174D] hover:bg-[#831843] text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteModalProps {
  title: string;
  message: string;
  open: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteConfirmModal({
  title,
  message,
  open,
  onCancel,
  onConfirm,
}: DeleteModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl border border-slate-200 p-6 space-y-4">
        <h3 className="text-base font-bold text-rose-800">{title}</h3>
        <p className="text-sm text-slate-600">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
          >
            Confirm Delete
          </button>
        </div>
      </div>
    </div>
  );
}
