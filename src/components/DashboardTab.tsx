import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Clock,
  IndianRupee,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  Branch,
  BranchScope,
  CustomerBooking,
  DailyExpense,
  ReportPeriod,
  UserProfile,
} from '../types/lodge';
import {
  buildPeriodChartSeries,
  computeFinancialSummary,
  filterCustomersForFinancials,
  filterExpensesForFinancials,
  formatINR,
  getAllowedPeriods,
  getOverdueCheckouts,
  isRoomOccupied,
  PERIOD_LABELS,
  ROOMS_LIST,
} from '../utils/lodgeLogic';

interface DashboardTabProps {
  profile: UserProfile;
  selectedBranch: BranchScope;
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  customers: CustomerBooking[];
  expenses: DailyExpense[];
  onCheckout: (booking: CustomerBooking) => Promise<void>;
  onNavigateReview: () => void;
  pendingApprovalCount: number;
  pendingReviewCount: number;
}

const PIE_COLORS = ['#9D174D', '#15803D', '#D97706', '#475569'];

export function DashboardTab({
  profile,
  selectedBranch,
  period,
  onPeriodChange,
  customers,
  expenses,
  onCheckout,
  onNavigateReview,
  pendingApprovalCount,
  pendingReviewCount,
}: DashboardTabProps) {
  const allowedPeriods = getAllowedPeriods(profile.role);
  const effectivePeriod: ReportPeriod =
    profile.role === 'staff' ? '2days' : allowedPeriods.includes(period) ? period : 'monthly';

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

  const chartData = useMemo(
    () => buildPeriodChartSeries(scopedBookings, scopedExpenses, effectivePeriod),
    [scopedBookings, scopedExpenses, effectivePeriod]
  );

  const overdueList = useMemo(() => {
    const branchFiltered = customers.filter((c) => {
      if (profile.role === 'staff' && profile.branch !== 'all') return c.branch === profile.branch;
      if (selectedBranch !== 'all') return c.branch === selectedBranch;
      return true;
    });
    return getOverdueCheckouts(branchFiltered);
  }, [customers, profile.role, profile.branch, selectedBranch]);

  const paymentSplit = [
    { name: 'OYO Paid', value: summary.oyo },
    { name: 'UPI', value: summary.upi },
    { name: 'Cash', value: summary.cash },
    { name: 'Other', value: summary.other },
  ].filter((d) => d.value > 0);

  const branchesToShow: Branch[] =
    profile.role === 'staff' && profile.branch !== 'all'
      ? [profile.branch]
      : selectedBranch === 'all'
      ? ['Dhankawadi', 'Nahre']
      : [selectedBranch];

  return (
    <div className="space-y-6">
      {/* Period Selector & Role Financial Scope Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Financial Window
          </div>
          <div className="text-sm font-medium text-slate-700 mt-0.5">
            {profile.role === 'staff'
              ? 'Staff access is restricted to the last 2 days (Today & Yesterday) for your branch.'
              : `Showing ${PERIOD_LABELS[effectivePeriod]} earnings, expenses, and net collection.`}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reporting timeframe">
          {allowedPeriods.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPeriodChange(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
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

      {/* Admin / Manager Action Alert for Pending Approvals or Unreviewed Submissions */}
      {profile.role !== 'staff' && (pendingApprovalCount > 0 || pendingReviewCount > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {profile.role === 'admin' && pendingApprovalCount > 0 && (
                <>
                  <strong>{pendingApprovalCount}</strong> signup approval request
                  {pendingApprovalCount === 1 ? '' : 's'} waiting
                  {pendingReviewCount > 0 ? ' · ' : ''}
                </>
              )}
              {pendingReviewCount > 0 && (
                <>
                  <strong>{pendingReviewCount}</strong> staff/manager entr
                  {pendingReviewCount === 1 ? 'y' : 'ies'} ready for review
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateReview}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-900 hover:bg-amber-950 text-white text-xs font-semibold cursor-pointer"
          >
            Open Review Dashboard
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Overdue Check-Out Reminders */}
      {overdueList.length > 0 && (
        <div className="space-y-2">
          {overdueList.map((c) => {
            const is3hr = c.stay_type === '3hr';
            return (
              <div
                key={c.id}
                className={`px-4 py-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                  is3hr
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-rose-50 border-rose-300 text-rose-950'
                }`}
              >
                <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>
                      {is3hr ? '3-Hour Stay Completed' : 'Full-Day Check-Out Due'}
                    </strong>
                    {' · '}
                    {c.name} · {c.branch} Room <strong className="font-mono">{c.room}</strong> ·
                    Out: <span className="font-mono">{c.check_out.replace('T', ' ')}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onCheckout(c)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Check-Out Now
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Bookings ({PERIOD_LABELS[effectivePeriod]})</span>
            <Users className="w-4 h-4 text-rose-700" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 mt-2">
            {summary.bookingCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {scopedBookings.filter((b) => !b.checked_out).length} active ·{' '}
            {scopedBookings.filter((b) => b.checked_out).length} checked out
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Earnings</span>
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="font-mono text-2xl font-bold text-emerald-700 mt-2">
            {formatINR(summary.totalEarnings)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            UPI {formatINR(summary.upi)} · Cash {formatINR(summary.cash)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Expenses ({summary.expenseCount})</span>
            <TrendingDown className="w-4 h-4 text-rose-700" />
          </div>
          <div className="font-mono text-2xl font-bold text-rose-700 mt-2">
            {formatINR(summary.totalExpenses)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {PERIOD_LABELS[effectivePeriod]} operating spend
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Net Profit</span>
            <IndianRupee className="w-4 h-4 text-slate-700" />
          </div>
          <div
            className={`font-mono text-2xl font-bold mt-2 ${
              summary.netProfit >= 0 ? 'text-slate-900' : 'text-rose-700'
            }`}
          >
            {formatINR(summary.netProfit)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Earnings minus expenses
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Earnings vs Expenses ({PERIOD_LABELS[effectivePeriod]})
              </h2>
              <p className="text-xs text-slate-500">
                Breakdown across {effectivePeriod === '6months' || effectivePeriod === '1year' || effectivePeriod === '2years' ? 'months' : 'days'}
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val) => formatINR(Number(val ?? 0))}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="earnings" name="Earnings" fill="#15803D" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#BE123C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No financial records in this timeframe yet.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Payment Mode Split</h2>
            <p className="text-xs text-slate-500">{PERIOD_LABELS[effectivePeriod]} collections</p>
          </div>

          <div className="h-44 w-full">
            {paymentSplit.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentSplit}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={72}
                    paddingAngle={2}
                  >
                    {paymentSplit.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatINR(Number(val ?? 0))} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No payments recorded yet.
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">OYO Paid</span>
              <span className="font-mono font-semibold text-slate-900">{formatINR(summary.oyo)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">UPI</span>
              <span className="font-mono font-semibold text-slate-900">{formatINR(summary.upi)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Cash</span>
              <span className="font-mono font-semibold text-slate-900">{formatINR(summary.cash)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Other</span>
              <span className="font-mono font-semibold text-slate-900">{formatINR(summary.other)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Branch Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {branchesToShow.map((br) => {
          const brBookings = scopedBookings.filter((c) => c.branch === br);
          const brExpenses = scopedExpenses.filter((e) => e.branch === br);
          const brSum = computeFinancialSummary(brBookings, brExpenses);
          const occCount = ROOMS_LIST[br].filter((r) => isRoomOccupied(customers, br, r)).length;
          return (
            <div key={br} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{br} Branch</h3>
                  <p className="text-[11px] text-slate-500">
                    {br === 'Nahre'
                      ? `${ROOMS_LIST.Nahre.length} Total Rooms (17 Lodge + 5 PG)`
                      : `${ROOMS_LIST[br].length} Total Rooms`}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-700">
                  {occCount}/{ROOMS_LIST[br].length} Rooms Occupied
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div>
                  <div className="text-[11px] text-slate-500">Earnings</div>
                  <div className="font-mono text-base font-bold text-emerald-700">
                    {formatINR(brSum.totalEarnings)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Expenses</div>
                  <div className="font-mono text-base font-bold text-rose-700">
                    {formatINR(brSum.totalExpenses)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Net</div>
                  <div className="font-mono text-base font-bold text-slate-900">
                    {formatINR(brSum.netProfit)}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 font-mono">
                OYO {formatINR(brSum.oyo)} · UPI {formatINR(brSum.upi)} · Cash{' '}
                {formatINR(brSum.cash)} · Other {formatINR(brSum.other)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
