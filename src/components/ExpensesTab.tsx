import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  Branch,
  BranchScope,
  DailyExpense,
  ExpenseCategory,
  ExpenseMode,
  Language,
  ReportPeriod,
  UserProfile,
} from '../types/lodge';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_MODES,
  filterExpensesForFinancials,
  formatINR,
  getAllowedPeriods,
  I18N,
  PERIOD_LABELS,
  toLocalDateStr,
} from '../utils/lodgeLogic';

interface ExpensesTabProps {
  profile: UserProfile;
  selectedBranch: BranchScope;
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  lang: Language;
  expenses: DailyExpense[];
  onAddExpense: (payload: {
    date: string;
    branch: Branch;
    category: ExpenseCategory;
    description: string;
    mode: ExpenseMode;
    amount: number;
  }) => Promise<void>;
  onDeleteExpense: (expense: DailyExpense) => void;
}

export function ExpensesTab({
  profile,
  selectedBranch,
  period,
  onPeriodChange,
  lang,
  expenses,
  onAddExpense,
  onDeleteExpense,
}: ExpensesTabProps) {
  const t = I18N[lang];
  const isStaff = profile.role === 'staff';
  const allowedPeriods = getAllowedPeriods(profile.role);
  const effectivePeriod: ReportPeriod = isStaff
    ? '2days'
    : allowedPeriods.includes(period)
    ? period
    : 'monthly';

  const [date, setDate] = useState(toLocalDateStr());
  const [branch, setBranch] = useState<Branch>(
    isStaff && profile.branch !== 'all' ? profile.branch : 'Dhankawadi'
  );
  const [category, setCategory] = useState<ExpenseCategory>('Cleaning');
  const [mode, setMode] = useState<ExpenseMode>('Cash');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scopedExpenses = useMemo(
    () =>
      filterExpensesForFinancials(
        expenses,
        profile.role,
        profile.branch,
        selectedBranch,
        effectivePeriod
      ),
    [expenses, profile.role, profile.branch, selectedBranch, effectivePeriod]
  );

  const totalSpent = useMemo(
    () => scopedExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [scopedExpenses]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = Number(amount);
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      setError('Enter a valid expense amount greater than ₹0.');
      return;
    }
    const effectiveBranch: Branch = isStaff && profile.branch !== 'all' ? profile.branch : branch;
    setError(null);
    setSaving(true);
    try {
      await onAddExpense({
        date,
        branch: effectiveBranch,
        category,
        description: description.trim(),
        mode,
        amount: numericAmt,
      });
      setAmount('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">{t.expTitle}</h2>
          <span className="text-xs font-medium text-slate-500">
            {isStaff
              ? `Staff Mode · ${profile.branch} Branch · 2-Day Expense Window`
              : profile.role === 'admin'
              ? 'Admin Mode · Full Add, Review & Delete'
              : 'Manager Mode · Multi-Branch Add & Multi-Period View'}
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="ex-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Date *
            </label>
            <input
              id="ex-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="ex-branch" className="block text-xs font-semibold text-slate-700 mb-1">
              Branch *
            </label>
            <select
              id="ex-branch"
              disabled={isStaff}
              value={branch}
              onChange={(e) => setBranch(e.target.value as Branch)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white disabled:bg-slate-50"
            >
              <option value="Dhankawadi">Dhankawadi</option>
              <option value="Nahre">Nahre</option>
            </select>
          </div>

          <div>
            <label htmlFor="ex-cat" className="block text-xs font-semibold text-slate-700 mb-1">
              Category *
            </label>
            <select
              id="ex-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ex-amt" className="block text-xs font-semibold text-slate-700 mb-1">
              Amount (₹) *
            </label>
            <input
              id="ex-amt"
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 450"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-semibold"
            />
          </div>

          <div>
            <label htmlFor="ex-mode" className="block text-xs font-semibold text-slate-700 mb-1">
              Paid Via *
            </label>
            <select
              id="ex-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as ExpenseMode)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {EXPENSE_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="ex-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Description / Note
            </label>
            <input
              id="ex-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional note (e.g. Bedsheet washing, drinking water jars)"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#9D174D] hover:bg-[#831843] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Saving…' : 'Add Expense'}
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Expenses Ledger ({PERIOD_LABELS[effectivePeriod]})
            </h3>
            <p className="text-xs text-slate-500">
              {scopedExpenses.length} entries · Total{' '}
              <span className="font-mono font-bold text-rose-700">{formatINR(totalSpent)}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {allowedPeriods.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPeriodChange(p)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  effectivePeriod === p
                    ? 'bg-[#9D174D] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Note &amp; Filled By</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedExpenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    No expenses recorded for {PERIOD_LABELS[effectivePeriod]}.
                  </td>
                </tr>
              ) : (
                scopedExpenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{ex.date}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {ex.branch}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                      {ex.category}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-700">{ex.description || '—'}</div>
                      <div className="text-[11px] text-slate-500">
                        Filled by <span className="font-semibold text-rose-800">{ex.addedByName}</span> (
                        {ex.addedByRole}) ·{' '}
                        <span
                          className={
                            ex.reviewStatus === 'reviewed' ? 'text-emerald-700' : 'text-amber-700'
                          }
                        >
                          {ex.reviewStatus === 'reviewed' ? 'Verified' : 'Pending Review'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{ex.mode}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-rose-700 whitespace-nowrap">
                      {formatINR(ex.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {profile.role === 'admin' ? (
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(ex)}
                          title="Delete Expense"
                          className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">View Only</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
