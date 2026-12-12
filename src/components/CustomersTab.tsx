import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Printer, Search, Trash2 } from 'lucide-react';
import type { BranchScope, CustomerBooking, UserProfile } from '../types/lodge';
import {
  filterVisibleCustomers,
  formatINR,
  formatMaskedAadhaar,
} from '../utils/lodgeLogic';

interface CustomersTabProps {
  profile: UserProfile;
  selectedBranch: BranchScope;
  customers: CustomerBooking[];
  onOpenReceipt: (booking: CustomerBooking) => void;
  onEdit: (booking: CustomerBooking) => void;
  onCheckout: (booking: CustomerBooking) => Promise<void>;
  onDelete: (booking: CustomerBooking) => void;
}

export function CustomersTab({
  profile,
  selectedBranch,
  customers,
  onOpenReceipt,
  onEdit,
  onCheckout,
  onDelete,
}: CustomersTabProps) {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'checked_out'>('all');

  const visibleCustomers = useMemo(
    () => filterVisibleCustomers(customers, profile.role, profile.branch, selectedBranch),
    [customers, profile.role, profile.branch, selectedBranch]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleCustomers.filter((c) => {
      if (statusFilter === 'active' && c.checked_out) return false;
      if (statusFilter === 'checked_out' && !c.checked_out) return false;
      if (dateFilter && c.check_in.slice(0, 10) !== dateFilter) return false;
      if (q) {
        const hay =
          `${c.name} ${c.mobile} ${c.aadhaar_last4} ${c.room} ${c.receipt_no} ${c.addedByName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleCustomers, search, dateFilter, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest, mobile, room, receipt, staff…"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-rose-700"
          />
        </div>

        {profile.role !== 'staff' && (
          <input
            type="date"
            aria-label="Filter by check-in date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
          />
        )}

        <select
          aria-label="Filter by stay status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'checked_out')}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium bg-white"
        >
          <option value="all">All Stays</option>
          <option value="active">Active (In Room)</option>
          <option value="checked_out">Checked Out</option>
        </select>

        {(search || dateFilter || statusFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setDateFilter('');
              setStatusFilter('all');
            }}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {profile.role === 'staff' && (
        <div className="text-xs text-slate-500 px-1">
          Showing active stays and bookings from the last 2 days for {profile.branch} Branch.
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
            <tr>
              <th className="px-4 py-3">Guest &amp; Attribution</th>
              <th className="px-4 py-3">Branch / Room</th>
              <th className="px-4 py-3">Aadhaar</th>
              <th className="px-4 py-3">Check-In / Out</th>
              <th className="px-4 py-3">Split Payment</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                  No matching customer records found.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      {c.mobile} · {c.guests}G · {c.receipt_no}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Filled by <span className="font-semibold text-rose-800">{c.addedByName}</span> (
                      {c.addedByRole})
                      {c.updatedByName && c.updatedByName !== c.addedByName && (
                        <> · Edited by {c.updatedByName}</>
                      )}
                      {c.reviewStatus === 'reviewed' ? (
                        <span className="text-emerald-700"> · Verified</span>
                      ) : (
                        <span className="text-amber-700"> · Pending Review</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{c.branch}</div>
                    <div className="text-xs font-mono">
                      Room {c.room} ·{' '}
                      <span className={c.checked_out ? 'text-slate-400' : 'text-emerald-700 font-semibold'}>
                        {c.checked_out ? 'Out' : 'Active'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {formatMaskedAadhaar(c.aadhaar_last4)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    <div>In: {c.check_in.replace('T', ' ')}</div>
                    <div>Out: {c.check_out.replace('T', ' ')}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                    OYO {c.oyo} · UPI {c.upi} · Cash {c.cash} · Oth {c.other}
                    {c.other_note ? ` (${c.other_note})` : ''}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                    {formatINR(c.total)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(c)}
                        title="Print Receipt"
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {(profile.role === 'admin' || profile.role === 'manager') && (
                        <button
                          type="button"
                          onClick={() => onEdit(c)}
                          title="Edit Booking"
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!c.checked_out && (
                        <button
                          type="button"
                          onClick={() => void onCheckout(c)}
                          title="Check Out"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Out
                        </button>
                      )}
                      {profile.role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => onDelete(c)}
                          title="Delete Record"
                          className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
