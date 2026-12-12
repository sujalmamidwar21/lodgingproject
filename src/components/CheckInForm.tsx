import React, { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import type {
  Branch,
  CustomerBooking,
  Language,
  StayType,
  UserProfile,
} from '../types/lodge';
import type { SaveCustomerPayload } from '../services/lodgeApi';
import {
  filterVisibleCustomers,
  formatINR,
  getDefaultStayDates,
  getPgUsedBeds,
  I18N,
  isRoomOccupied,
  NAHRE_PG_BEDS,
  ROOMS_LIST,
  validateBookingInput,
} from '../utils/lodgeLogic';

interface CheckInFormProps {
  profile: UserProfile;
  lang: Language;
  customers: CustomerBooking[];
  editingBooking: CustomerBooking | null;
  preselectedBranch?: Branch | null;
  preselectedRoom?: string | null;
  onCancelEdit: () => void;
  onSave: (payload: SaveCustomerPayload, editing: CustomerBooking | null) => Promise<void>;
}

export function CheckInForm({
  profile,
  lang,
  customers,
  editingBooking,
  preselectedBranch,
  preselectedRoom,
  onCancelEdit,
  onSave,
}: CheckInFormProps) {
  const t = I18N[lang];
  const isStaff = profile.role === 'staff';
  const defaultBranch: Branch =
    isStaff && profile.branch !== 'all'
      ? profile.branch
      : preselectedBranch || editingBooking?.branch || 'Dhankawadi';

  const initDates = getDefaultStayDates('full_day');

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [address, setAddress] = useState('');
  const [branch, setBranch] = useState<Branch>(defaultBranch);
  const [room, setRoom] = useState<string>(preselectedRoom || ROOMS_LIST[defaultBranch][0]);
  const [stayType, setStayType] = useState<StayType>('full_day');
  const [checkIn, setCheckIn] = useState(initDates.checkIn);
  const [checkOut, setCheckOut] = useState(initDates.checkOut);
  const [guests, setGuests] = useState(2);
  const [oyo, setOyo] = useState(0);
  const [upi, setUpi] = useState(0);
  const [cash, setCash] = useState(0);
  const [other, setOther] = useState(0);
  const [otherNote, setOtherNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingBooking) {
      setName(editingBooking.name);
      setMobile(editingBooking.mobile);
      setAadhaar('');
      setAddress(editingBooking.address);
      setBranch(editingBooking.branch);
      setRoom(editingBooking.room);
      setStayType(editingBooking.stay_type);
      setCheckIn(editingBooking.check_in);
      setCheckOut(editingBooking.check_out);
      setGuests(editingBooking.guests);
      setOyo(editingBooking.oyo);
      setUpi(editingBooking.upi);
      setCash(editingBooking.cash);
      setOther(editingBooking.other);
      setOtherNote(editingBooking.other_note);
      setError(null);
      return;
    }

    const br: Branch =
      isStaff && profile.branch !== 'all'
        ? profile.branch
        : preselectedBranch || 'Dhankawadi';
    setBranch(br);
    setRoom(preselectedRoom && ROOMS_LIST[br].includes(preselectedRoom) ? preselectedRoom : ROOMS_LIST[br][0]);
  }, [editingBooking, preselectedBranch, preselectedRoom, isStaff, profile.branch]);

  const handleStayTypeChange = (nextType: StayType) => {
    setStayType(nextType);
    if (!editingBooking) {
      const d = getDefaultStayDates(nextType);
      setCheckIn(d.checkIn);
      setCheckOut(d.checkOut);
    }
  };

  const handleBranchChange = (nextBranch: Branch) => {
    setBranch(nextBranch);
    setRoom(ROOMS_LIST[nextBranch][0]);
  };

  const handleReset = () => {
    const br: Branch = isStaff && profile.branch !== 'all' ? profile.branch : 'Dhankawadi';
    const d = getDefaultStayDates('full_day');
    setName('');
    setMobile('');
    setAadhaar('');
    setAddress('');
    setBranch(br);
    setRoom(ROOMS_LIST[br][0]);
    setStayType('full_day');
    setCheckIn(d.checkIn);
    setCheckOut(d.checkOut);
    setGuests(2);
    setOyo(0);
    setUpi(0);
    setCash(0);
    setOther(0);
    setOtherNote('');
    setError(null);
    if (editingBooking) onCancelEdit();
  };

  const total = Math.max(0, oyo) + Math.max(0, upi) + Math.max(0, cash) + Math.max(0, other);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digitsAadhaar = aadhaar.replace(/\D/g, '');
    const effectiveBranch: Branch = isStaff && profile.branch !== 'all' ? profile.branch : branch;

    const validationError = validateBookingInput(
      {
        name,
        mobile,
        aadhaarDigits: digitsAadhaar,
        address,
        branch: effectiveBranch,
        room,
        checkIn,
        checkOut,
        guests: Number(guests),
        oyo: Math.max(0, Number(oyo || 0)),
        upi: Math.max(0, Number(upi || 0)),
        cash: Math.max(0, Number(cash || 0)),
        other: Math.max(0, Number(other || 0)),
        otherNote,
        isEdit: Boolean(editingBooking),
        excludeId: editingBooking?.id || null,
      },
      customers
    );

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave(
        {
          branch: effectiveBranch,
          name: name.trim(),
          mobile: mobile.trim(),
          aadhaar_last4:
            digitsAadhaar.length === 12
              ? digitsAadhaar.slice(-4)
              : editingBooking?.aadhaar_last4 || '0000',
          address: address.trim(),
          room,
          stay_type: stayType,
          check_in: checkIn,
          check_out: checkOut,
          guests: Number(guests),
          oyo: Math.max(0, Number(oyo || 0)),
          upi: Math.max(0, Number(upi || 0)),
          cash: Math.max(0, Number(cash || 0)),
          other: Math.max(0, Number(other || 0)),
          other_note: other > 0 ? otherNote.trim() : '',
        },
        editingBooking
      );
      handleReset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save booking.');
    } finally {
      setSaving(false);
    }
  };

  const recentFilled = filterVisibleCustomers(
    customers,
    profile.role,
    profile.branch,
    profile.role === 'staff' ? profile.branch : 'all'
  ).slice(0, 6);

  return (
    <div className="space-y-6">
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {editingBooking ? `Edit Check-In (${editingBooking.receipt_no})` : t.formTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Recorded under {profile.displayName} ({profile.role.toUpperCase()}) · All changes are
            logged for Admin review.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {editingBooking ? 'Cancel Edit' : 'Clear Form'}
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label htmlFor="ci-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblName}
          </label>
          <input
            id="ci-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rajesh Deshmukh"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-rose-700"
          />
        </div>

        <div>
          <label htmlFor="ci-mobile" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblMobile}
          </label>
          <input
            id="ci-mobile"
            required
            maxLength={10}
            inputMode="numeric"
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-rose-700"
          />
        </div>

        <div>
          <label htmlFor="ci-aadhaar" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblAadhaar}
          </label>
          <input
            id="ci-aadhaar"
            required={!editingBooking}
            maxLength={12}
            inputMode="numeric"
            value={aadhaar}
            onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, '').slice(0, 12))}
            placeholder={
              editingBooking
                ? `Current: XXXX XXXX ${editingBooking.aadhaar_last4} (optional)`
                : '12 digits (stored masked)'
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-rose-700"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="ci-address" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblAddress}
          </label>
          <input
            id="ci-address"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="City, District, State"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-rose-700"
          />
        </div>

        <div>
          <label htmlFor="ci-branch" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblBranch}
          </label>
          <select
            id="ci-branch"
            value={branch}
            disabled={isStaff}
            onChange={(e) => handleBranchChange(e.target.value as Branch)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white disabled:bg-slate-50 disabled:text-slate-500"
          >
            <option value="Dhankawadi">Dhankawadi</option>
            <option value="Nahre">Nahre</option>
          </select>
        </div>

        <div>
          <label htmlFor="ci-room" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblRoom}
          </label>
          <select
            id="ci-room"
            required
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
          >
            {ROOMS_LIST[branch].map((rm) => {
              if (branch === 'Nahre' && rm.startsWith('PG')) {
                const used = getPgUsedBeds(customers, branch, rm, editingBooking?.id);
                const cap = NAHRE_PG_BEDS[rm] || 3;
                return (
                  <option key={rm} value={rm}>
                    {rm} (PG · {used}/{cap} Beds)
                  </option>
                );
              }
              const occ = isRoomOccupied(customers, branch, rm, editingBooking?.id);
              return (
                <option key={rm} value={rm}>
                  Room {rm} ({occ ? 'Occupied' : 'Vacant'})
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label htmlFor="ci-stay" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Stay Type *
          </label>
          <select
            id="ci-stay"
            value={stayType}
            onChange={(e) => handleStayTypeChange(e.target.value as StayType)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
          >
            <option value="full_day">Full Day (12:00 PM – 11:00 AM)</option>
            <option value="3hr">3 Hours Short Stay</option>
          </select>
        </div>

        <div>
          <label htmlFor="ci-guests" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblGuests}
          </label>
          <input
            id="ci-guests"
            type="number"
            min={1}
            max={20}
            required
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
          />
        </div>

        <div>
          <label htmlFor="ci-in" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblCheckIn}
          </label>
          <input
            id="ci-in"
            type="datetime-local"
            required
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
          />
        </div>

        <div>
          <label htmlFor="ci-out" className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.lblCheckOut}
          </label>
          <input
            id="ci-out"
            type="datetime-local"
            required
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
          />
        </div>
      </div>

      {/* Split Payment Section */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">{t.paySectionTitle}</h3>
          <span className="text-xs text-slate-500">Split across OYO, UPI, Cash, or Other</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label htmlFor="p-oyo" className="block text-xs font-semibold text-slate-700 mb-1">
              OYO Paid (₹)
            </label>
            <input
              id="p-oyo"
              type="number"
              min={0}
              value={oyo}
              onChange={(e) => setOyo(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono font-semibold"
            />
          </div>
          <div>
            <label htmlFor="p-upi" className="block text-xs font-semibold text-slate-700 mb-1">
              UPI (₹)
            </label>
            <input
              id="p-upi"
              type="number"
              min={0}
              value={upi}
              onChange={(e) => setUpi(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono font-semibold"
            />
          </div>
          <div>
            <label htmlFor="p-cash" className="block text-xs font-semibold text-slate-700 mb-1">
              Cash (₹)
            </label>
            <input
              id="p-cash"
              type="number"
              min={0}
              value={cash}
              onChange={(e) => setCash(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono font-semibold"
            />
          </div>
          <div>
            <label htmlFor="p-other" className="block text-xs font-semibold text-slate-700 mb-1">
              Other (₹)
            </label>
            <input
              id="p-other"
              type="number"
              min={0}
              value={other}
              onChange={(e) => setOther(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono font-semibold"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="block text-xs font-bold text-emerald-800 mb-1">{t.lblTotal}</span>
            <div className="w-full px-3 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 font-mono text-sm font-bold">
              {formatINR(total)}
            </div>
          </div>
        </div>

        {other > 0 && (
          <div>
            <label htmlFor="p-other-note" className="block text-xs font-semibold text-slate-700 mb-1">
              Other Payment Note *
            </label>
            <input
              id="p-other-note"
              required
              value={otherNote}
              onChange={(e) => setOtherNote(e.target.value)}
              placeholder="e.g. HDFC Card / NEFT Transfer"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9D174D] hover:bg-[#831843] disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving to Database…' : editingBooking ? 'Update Booking' : t.btnSave}
        </button>
      </div>
    </form>

    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Recently Filled Check-Ins ({recentFilled.length})
          </h3>
          <p className="text-xs text-slate-500">
            Newly submitted entries appear here and in the Customers &amp; Review lists right away.
          </p>
        </div>
      </div>
      {recentFilled.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-400">
          No check-ins filled yet. Submit the form above to record a guest stay.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {recentFilled.map((c) => (
            <div
              key={c.id}
              className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm hover:bg-slate-50/70"
            >
              <div>
                <div className="font-semibold text-slate-900">
                  {c.name}{' '}
                  <span className="font-mono text-xs text-slate-500 font-normal">
                    · {c.branch} · Room {c.room} ({c.receipt_no})
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Filled by <strong className="text-rose-800">{c.addedByName}</strong> (
                  {c.addedByRole.toUpperCase()}) · In {c.check_in.replace('T', ' ')}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold text-emerald-700">{formatINR(c.total)}</span>
                <span
                  className={`text-xs font-semibold ${
                    c.checked_out ? 'text-slate-400' : 'text-emerald-700'
                  }`}
                >
                  {c.checked_out ? 'Checked Out' : 'Active'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
    </div>
  );
}
