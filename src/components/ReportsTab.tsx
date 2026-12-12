import React, { useMemo } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ActivityLog,
  Branch,
  BranchScope,
  CustomerBooking,
  DailyExpense,
  ExpenseCategory,
  ExpenseMode,
  Language,
  ReportPeriod,
  StayType,
  UserProfile,
} from '../types/lodge';
import type { SaveCustomerPayload } from '../services/lodgeApi';
import {
  ADMIN_MANAGER_PERIODS,
  buildPeriodChartSeries,
  computeFinancialSummary,
  EXPENSE_CATEGORIES,
  EXPENSE_MODES,
  filterCustomersForFinancials,
  filterExpensesForFinancials,
  formatINR,
  I18N,
  PERIOD_LABELS,
  toLocalDateStr,
} from '../utils/lodgeLogic';

interface ReportsTabProps {
  profile: UserProfile;
  selectedBranch: BranchScope;
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  lang: Language;
  customers: CustomerBooking[];
  expenses: DailyExpense[];
  activityLogs: ActivityLog[];
  onImportRows: (
    bookings: SaveCustomerPayload[],
    expenses: Array<{
      date: string;
      branch: Branch;
      category: ExpenseCategory;
      description: string;
      mode: ExpenseMode;
      amount: number;
    }>
  ) => Promise<void>;
  onToast: (msg: string, ok?: boolean) => void;
}

export function ReportsTab({
  profile,
  selectedBranch,
  period,
  onPeriodChange,
  lang,
  customers,
  expenses,
  activityLogs,
  onImportRows,
  onToast,
}: ReportsTabProps) {
  const t = I18N[lang];
  const effectivePeriod: ReportPeriod = ADMIN_MANAGER_PERIODS.includes(period) ? period : 'monthly';

  const scopedBookings = useMemo(
    () =>
      filterCustomersForFinancials(
        customers,
        profile.role,
        profile.branch,
        selectedBranch,
        effectivePeriod
      ),
    [customers, profile.role, profile.branch, selectedBranch, effectivePeriod]
  );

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

  const summary = useMemo(
    () => computeFinancialSummary(scopedBookings, scopedExpenses),
    [scopedBookings, scopedExpenses]
  );

  const chartSeries = useMemo(
    () => buildPeriodChartSeries(scopedBookings, scopedExpenses, effectivePeriod),
    [scopedBookings, scopedExpenses, effectivePeriod]
  );

  // Quick comparison across all multi-period horizons (Weekly, Monthly, 6M, 1Y, 2Y)
  const horizonComparison = useMemo(() => {
    const horizons: ReportPeriod[] = ['weekly', 'monthly', '6months', '1year', '2years'];
    return horizons.map((h) => {
      const b = filterCustomersForFinancials(customers, profile.role, profile.branch, selectedBranch, h);
      const ex = filterExpensesForFinancials(expenses, profile.role, profile.branch, selectedBranch, h);
      const s = computeFinancialSummary(b, ex);
      return { period: h, label: PERIOD_LABELS[h], ...s };
    });
  }, [customers, expenses, profile.role, profile.branch, selectedBranch]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const custRows = scopedBookings.map((c) => ({
      ReceiptNo: c.receipt_no,
      Branch: c.branch,
      CustomerName: c.name,
      Mobile: c.mobile,
      AadhaarLast4: c.aadhaar_last4,
      Address: c.address,
      Room: c.room,
      StayType: c.stay_type,
      CheckIn: c.check_in,
      CheckOut: c.check_out,
      Guests: c.guests,
      OYO: c.oyo,
      UPI: c.upi,
      Cash: c.cash,
      Other: c.other,
      OtherNote: c.other_note,
      Total: c.total,
      CheckedOut: c.checked_out ? 'Yes' : 'No',
      AddedBy: c.addedByName,
      AddedByRole: c.addedByRole,
      ReviewStatus: c.reviewStatus,
    }));
    const expRows = scopedExpenses.map((e) => ({
      Date: e.date,
      Branch: e.branch,
      Category: e.category,
      Description: e.description,
      Mode: e.mode,
      Amount: e.amount,
      AddedBy: e.addedByName,
      AddedByRole: e.addedByRole,
      ReviewStatus: e.reviewStatus,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(custRows), 'Customers');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), 'DailyExpenses');
    XLSX.writeFile(wb, `BlossomInn_${effectivePeriod}_${toLocalDateStr()}.xlsx`);
    onToast('Excel report exported (.xlsx)');
  };

  const handleBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      period: effectivePeriod,
      branchScope: selectedBranch,
      customers: scopedBookings,
      expenses: scopedExpenses,
      activityLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BlossomInn_Backup_${toLocalDateStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('JSON backup downloaded');
  };

  const handleImportExcel = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const wb = XLSX.read(new Uint8Array(e.target?.result as ArrayBuffer), { type: 'array' });
        const importedBookings: SaveCustomerPayload[] = [];
        const importedExpenses: Array<{
          date: string;
          branch: Branch;
          category: ExpenseCategory;
          description: string;
          mode: ExpenseMode;
          amount: number;
        }> = [];

        if (wb.Sheets['Customers']) {
          const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Customers']);
          for (const r of rows) {
            const mobile = String(r.Mobile || '').replace(/\D/g, '').slice(0, 10);
            const name = String(r.CustomerName || '').trim();
            if (!name || mobile.length !== 10) continue;
            const br: Branch = String(r.Branch) === 'Nahre' ? 'Nahre' : 'Dhankawadi';
            importedBookings.push({
              branch: br,
              name,
              mobile,
              aadhaar_last4: String(r.AadhaarLast4 || '0000').replace(/\D/g, '').padStart(4, '0').slice(-4),
              address: String(r.Address || 'Pune').trim() || 'Pune',
              room: String(r.Room || '101'),
              stay_type: (String(r.StayType) === '3hr' ? '3hr' : 'full_day') as StayType,
              check_in: String(r.CheckIn || `${toLocalDateStr()}T12:00`),
              check_out: String(r.CheckOut || `${toLocalDateStr()}T23:00`),
              guests: Math.max(1, Math.min(20, Number(r.Guests || 1))),
              oyo: Math.max(0, Number(r.OYO || 0)),
              upi: Math.max(0, Number(r.UPI || 0)),
              cash: Math.max(0, Number(r.Cash || 0)),
              other: Math.max(0, Number(r.Other || 0)),
              other_note: String(r.OtherNote || ''),
            });
          }
        }

        if (wb.Sheets['DailyExpenses']) {
          const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['DailyExpenses']);
          for (const r of rows) {
            const amt = Number(r.Amount || 0);
            if (amt <= 0) continue;
            const br: Branch = String(r.Branch) === 'Nahre' ? 'Nahre' : 'Dhankawadi';
            const cat = EXPENSE_CATEGORIES.includes(String(r.Category) as ExpenseCategory)
              ? (String(r.Category) as ExpenseCategory)
              : 'Other';
            const mode = EXPENSE_MODES.includes(String(r.Mode) as ExpenseMode)
              ? (String(r.Mode) as ExpenseMode)
              : 'Cash';
            const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(r.Date || ''))
              ? String(r.Date)
              : toLocalDateStr();
            importedExpenses.push({
              date: dateStr,
              branch: br,
              category: cat,
              description: String(r.Description || ''),
              mode,
              amount: amt,
            });
          }
        }

        if (importedBookings.length === 0 && importedExpenses.length === 0) {
          onToast('No valid rows found in Excel file.', false);
          return;
        }
        await onImportRows(importedBookings, importedExpenses);
      } catch {
        onToast('Could not read Excel file.', false);
      }
    };
    reader.readAsArrayBuffer(file);
    ev.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Period Selector & Data Export/Import Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {ADMIN_MANAGER_PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPeriodChange(p)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                effectivePeriod === p
                  ? 'bg-[#9D174D] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel
          </button>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import Excel
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleBackupJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            JSON Backup
          </button>
        </div>
      </div>

      {/* Period Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">OYO + UPI</div>
          <div className="font-mono text-sm font-bold text-slate-900 mt-1">
            {formatINR(summary.oyo)} / {formatINR(summary.upi)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Cash + Other</div>
          <div className="font-mono text-sm font-bold text-slate-900 mt-1">
            {formatINR(summary.cash)} / {formatINR(summary.other)}
          </div>
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-emerald-800">
            Earnings ({summary.bookingCount})
          </div>
          <div className="font-mono text-lg font-bold text-emerald-700 mt-1">
            {formatINR(summary.totalEarnings)}
          </div>
        </div>
        <div className="bg-white border border-rose-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-rose-800">
            Expenses ({summary.expenseCount})
          </div>
          <div className="font-mono text-lg font-bold text-rose-700 mt-1">
            {formatINR(summary.totalExpenses)}
          </div>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white rounded-xl p-4">
          <div className="text-xs text-slate-300">Net ({PERIOD_LABELS[effectivePeriod]})</div>
          <div className="font-mono text-lg font-bold mt-1">{formatINR(summary.netProfit)}</div>
        </div>
      </div>

      {/* Multi-Horizon Summary Matrix (Weekly / Monthly / 6M / 1Y / 2Y) */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Multi-Horizon Performance Overview (Weekly → 2 Years)
          </h3>
          <p className="text-xs text-slate-500">
            Available exclusively to Managers and Admins across{' '}
            {selectedBranch === 'all' ? 'Dhankawadi & Nahre' : `${selectedBranch} Branch`}.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3 text-right">Bookings</th>
                <th className="px-4 py-3 text-right">Total Earnings</th>
                <th className="px-4 py-3 text-right">Expenses</th>
                <th className="px-4 py-3 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {horizonComparison.map((row) => (
                <tr
                  key={row.period}
                  onClick={() => onPeriodChange(row.period)}
                  className={`cursor-pointer transition ${
                    effectivePeriod === row.period ? 'bg-rose-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-slate-900">{row.label}</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700">
                    {row.bookingCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700">
                    {formatINR(row.totalEarnings)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-rose-700">
                    {formatINR(row.totalExpenses)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                    {formatINR(row.netProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Period Trend Chart */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">
          Revenue, Expenses &amp; Net Profit — {PERIOD_LABELS[effectivePeriod]}
        </h3>
        <div className="h-72 w-full">
          {chartSeries.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(val) => formatINR(Number(val ?? 0))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="earnings" name="Earnings" fill="#15803D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#BE123C" radius={[4, 4, 0, 0]} />
                <Bar dataKey="net" name="Net Profit" fill="#9D174D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No chart data available for this period.
            </div>
          )}
        </div>
      </div>

      {/* Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">{t.activityLogTitle}</h3>
        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
          {activityLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No activity logged yet.</div>
          ) : (
            activityLogs.map((log) => (
              <div key={log.id} className="py-3 flex flex-wrap items-start justify-between gap-2 text-xs">
                <div className="space-y-1">
                  <div>
                    <span className="font-mono font-bold text-rose-800">{log.action}</span>
                    {' · '}
                    <span className="font-semibold text-slate-700">{log.branch}</span>
                    {' · '}
                    <span className="text-slate-800">{log.summary}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    By <strong>{log.actorName}</strong> ({log.actorRole})
                    {log.changes.length > 0 && ` · ${log.changes.join(' | ')}`}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                  {log.createdAt ? log.createdAt.slice(0, 16).replace('T', ' ') : ''}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
