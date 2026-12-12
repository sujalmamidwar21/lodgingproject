import React from 'react';
import { BedDouble, Plus } from 'lucide-react';
import type { Branch, BranchScope, CustomerBooking, Language, UserProfile } from '../types/lodge';
import {
  getPgUsedBeds,
  getTotalNahrePgUsed,
  I18N,
  NAHRE_PG_BEDS,
  NAHRE_PG_TOTAL_CAPACITY,
  ROOMS_LIST,
} from '../utils/lodgeLogic';

interface RoomsTabProps {
  profile: UserProfile;
  selectedBranch: BranchScope;
  lang: Language;
  customers: CustomerBooking[];
  onQuickBook: (branch: Branch, room: string) => void;
}

export function RoomsTab({
  profile,
  selectedBranch,
  lang,
  customers,
  onQuickBook,
}: RoomsTabProps) {
  const t = I18N[lang];
  const branches: Branch[] =
    profile.role === 'staff' && profile.branch !== 'all'
      ? [profile.branch]
      : selectedBranch === 'all'
      ? ['Dhankawadi', 'Nahre']
      : [selectedBranch];

  const pgUsedTotal = getTotalNahrePgUsed(customers);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BedDouble className="w-5 h-5 text-rose-800" />
          <h2 className="text-base font-bold text-slate-900">{t.roomStatusTitle}</h2>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="text-emerald-700">Vacant / Beds Free</span>
          <span className="text-slate-300">·</span>
          <span className="text-rose-700">Occupied / Full</span>
        </div>
      </div>

      {branches.includes('Nahre') && (
        <div className="bg-rose-50/70 border border-rose-200 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-rose-950">
          <span className="font-semibold">
            Nahre PG Capacity · 5 PG Rooms (PG-1 to PG-5)
          </span>
          <span className="font-mono font-bold">
            {pgUsedTotal} / {NAHRE_PG_TOTAL_CAPACITY} Beds Occupied ·{' '}
            {Math.max(0, NAHRE_PG_TOTAL_CAPACITY - pgUsedTotal)} Available
          </span>
        </div>
      )}

      {branches.map((br) => (
        <div key={br} className="space-y-3">
          <h3 className="text-sm font-bold text-slate-700 px-1">
            {br === 'Nahre'
              ? `Nahre Branch (${ROOMS_LIST.Nahre.length} Total Rooms · 17 Lodge + 5 PG)`
              : `${br} Branch (${ROOMS_LIST[br].length} Total Rooms)`}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {ROOMS_LIST[br].map((rm) => {
              if (br === 'Nahre' && rm.startsWith('PG')) {
                const used = getPgUsedBeds(customers, br, rm);
                const cap = NAHRE_PG_BEDS[rm] || 3;
                const full = used >= cap;
                return (
                  <div
                    key={`${br}-${rm}`}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                      full
                        ? 'border-rose-200 bg-rose-50/60'
                        : 'border-emerald-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{br}</span>
                        <span className="font-mono font-semibold text-rose-800">
                          {used}/{cap} Beds
                        </span>
                      </div>
                      <div className="font-mono text-lg font-bold text-slate-900 mt-0.5">{rm}</div>
                    </div>
                    {full ? (
                      <div className="text-xs font-semibold text-rose-700">
                        Full ({cap}/{cap} Beds)
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onQuickBook(br, rm)}
                        className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {cap - used} Free · Book
                      </button>
                    )}
                  </div>
                );
              }

              const activeGuest = customers.find(
                (c) => c.branch === br && c.room === rm && !c.checked_out
              );

              return (
                <div
                  key={`${br}-${rm}`}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                    activeGuest
                      ? 'border-rose-200 bg-rose-50/60'
                      : 'border-emerald-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="text-[11px] text-slate-500">{br}</div>
                    <div className="font-mono text-lg font-bold text-slate-900 mt-0.5">
                      Room {rm}
                    </div>
                  </div>
                  {activeGuest ? (
                    <div className="text-xs font-semibold text-rose-800 truncate" title={activeGuest.name}>
                      Occupied · {activeGuest.name}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onQuickBook(br, rm)}
                      className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Vacant · Book
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
