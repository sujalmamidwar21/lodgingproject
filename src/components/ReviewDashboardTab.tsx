import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  Mail,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import type {
  ActivityLog,
  BranchScope,
  CustomerBooking,
  DailyExpense,
  EmailNotification,
  UserProfile,
  UserRole,
} from '../types/lodge';
import { formatINR } from '../utils/lodgeLogic';

interface ReviewDashboardTabProps {
  profile: UserProfile;
  users: UserProfile[];
  customers: CustomerBooking[];
  expenses: DailyExpense[];
  activityLogs: ActivityLog[];
  emailNotifications: EmailNotification[];
  onApproveUser: (target: UserProfile, role: UserRole, branch: BranchScope) => Promise<void>;
  onRejectUser: (target: UserProfile, reason: string) => Promise<void>;
  onUpdateUserRole: (target: UserProfile, role: UserRole, branch: BranchScope) => Promise<void>;
  onDeleteUser: (target: UserProfile) => void;
  onMarkBookingReviewed: (booking: CustomerBooking) => Promise<void>;
  onMarkExpenseReviewed: (expense: DailyExpense) => Promise<void>;
  onDeleteBooking: (booking: CustomerBooking) => void;
  onDeleteExpense: (expense: DailyExpense) => void;
}

type SubView = 'approvals' | 'submissions' | 'changes' | 'emails';

export function ReviewDashboardTab({
  profile,
  users,
  customers,
  expenses,
  activityLogs,
  emailNotifications,
  onApproveUser,
  onRejectUser,
  onUpdateUserRole,
  onDeleteUser,
  onMarkBookingReviewed,
  onMarkExpenseReviewed,
  onDeleteBooking,
  onDeleteExpense,
}: ReviewDashboardTabProps) {
  const isAdmin = profile.role === 'admin';
  const [subView, setSubView] = useState<SubView>(isAdmin ? 'approvals' : 'submissions');
  const [roleDrafts, setRoleDrafts] = useState<Record<string, UserRole>>({});
  const [branchDrafts, setBranchDrafts] = useState<Record<string, BranchScope>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<'all' | 'staff' | 'manager' | 'admin'>('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending_review'>('all');

  const pendingUsers = useMemo(() => users.filter((u) => u.status === 'pending'), [users]);
  const reviewedUsers = useMemo(() => users.filter((u) => u.status !== 'pending'), [users]);

  const submissions = useMemo(() => {
    const bookingItems = customers.map((c) => ({
      kind: 'booking' as const,
      id: c.id,
      date: c.check_in.slice(0, 16).replace('T', ' '),
      branch: c.branch,
      title: `${c.name} · Room ${c.room} (${c.receipt_no})`,
      detail: `OYO ${formatINR(c.oyo)} · UPI ${formatINR(c.upi)} · Cash ${formatINR(c.cash)} · Other ${formatINR(c.other)}`,
      amount: c.total,
      addedByName: c.addedByName,
      addedByRole: c.addedByRole,
      updatedByName: c.updatedByName,
      reviewStatus: c.reviewStatus,
      reviewedBy: c.reviewedBy,
      rawBooking: c,
    }));

    const expenseItems = expenses.map((e) => ({
      kind: 'expense' as const,
      id: e.id,
      date: e.date,
      branch: e.branch,
      title: `${e.category} Expense (${e.mode})`,
      detail: e.description || 'No additional note',
      amount: e.amount,
      addedByName: e.addedByName,
      addedByRole: e.addedByRole,
      updatedByName: '',
      reviewStatus: e.reviewStatus,
      reviewedBy: e.reviewedBy,
      rawExpense: e,
    }));

    return [...bookingItems, ...expenseItems]
      .filter((item) => {
        if (roleFilter !== 'all' && item.addedByRole !== roleFilter) return false;
        if (reviewFilter === 'pending_review' && item.reviewStatus !== 'pending_review') return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [customers, expenses, roleFilter, reviewFilter]);

  const pendingSubmissionsCount = useMemo(
    () =>
      customers.filter((c) => c.addedByRole !== 'admin' && c.reviewStatus === 'pending_review')
        .length +
      expenses.filter((e) => e.addedByRole !== 'admin' && e.reviewStatus === 'pending_review')
        .length,
    [customers, expenses]
  );

  const handleApprove = async (u: UserProfile) => {
    setBusyUid(u.uid);
    try {
      const assignedRole = roleDrafts[u.uid] || u.requestedRole;
      const assignedBranch =
        branchDrafts[u.uid] ||
        (assignedRole === 'staff' && u.branch === 'all' ? 'Dhankawadi' : u.branch);
      await onApproveUser(u, assignedRole, assignedBranch);
    } finally {
      setBusyUid(null);
    }
  };

  const handleReject = async (u: UserProfile) => {
    setBusyUid(u.uid);
    try {
      await onRejectUser(u, rejectReasons[u.uid] || 'Access request declined by Admin.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRoleUpdate = async (u: UserProfile) => {
    setBusyUid(u.uid);
    try {
      const nextRole = roleDrafts[u.uid] || u.role;
      const nextBranch =
        branchDrafts[u.uid] ||
        (nextRole === 'staff' && u.branch === 'all' ? 'Dhankawadi' : u.branch);
      await onUpdateUserRole(u, nextRole, nextBranch);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubView('approvals')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                subView === 'approvals'
                  ? 'bg-[#9D174D] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Account Approvals ({pendingUsers.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubView('submissions')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subView === 'submissions'
                ? 'bg-[#9D174D] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Filled Data ({customers.length + expenses.length} · {pendingSubmissionsCount} pending)
          </button>

          <button
            type="button"
            onClick={() => setSubView('changes')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subView === 'changes'
                ? 'bg-[#9D174D] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Updates &amp; Changes ({activityLogs.length})
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubView('emails')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                subView === 'emails'
                  ? 'bg-[#9D174D] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Email Notifications ({emailNotifications.length})
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: Admin One-Time Approval Queue & Team Access Matrix */}
      {subView === 'approvals' && isAdmin && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                Pending One-Time Signup Requests ({pendingUsers.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Approving or rejecting automatically updates account access and triggers an email
                status notification.
              </p>
            </div>

            {pendingUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No pending Staff or Manager signup requests right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingUsers.map((u) => {
                  const chosenRole = roleDrafts[u.uid] || u.requestedRole;
                  const chosenBranch =
                    branchDrafts[u.uid] ||
                    (chosenRole === 'staff' && u.branch === 'all' ? 'Dhankawadi' : u.branch);

                  return (
                    <div key={u.uid} className="p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-slate-900">{u.displayName}</div>
                          <div className="text-xs font-mono text-slate-500">{u.email}</div>
                          <div className="text-xs text-slate-600 mt-1">
                            Requested: <strong className="uppercase text-rose-800">{u.requestedRole}</strong>
                            {' · '}
                            Branch: <strong>{u.branch === 'all' ? 'All Branches' : u.branch}</strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Assign role for ${u.displayName}`}
                            value={chosenRole}
                            onChange={(e) => {
                              const nextRole = e.target.value as UserRole;
                              setRoleDrafts((prev) => ({ ...prev, [u.uid]: nextRole }));
                              if (nextRole === 'staff' && chosenBranch === 'all') {
                                setBranchDrafts((prev) => ({ ...prev, [u.uid]: 'Dhankawadi' }));
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                          >
                            <option value="staff">Staff (2-Day View)</option>
                            <option value="manager">Manager (2-Year Reports)</option>
                            <option value="admin">Admin / Approver (Full Control)</option>
                          </select>

                          <select
                            aria-label={`Assign branch for ${u.displayName}`}
                            value={chosenBranch}
                            onChange={(e) =>
                              setBranchDrafts((prev) => ({
                                ...prev,
                                [u.uid]: e.target.value as BranchScope,
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                          >
                            <option value="Dhankawadi">Dhankawadi</option>
                            <option value="Nahre">Nahre</option>
                            {chosenRole !== 'staff' && <option value="all">All Branches</option>}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="text"
                          value={rejectReasons[u.uid] || ''}
                          onChange={(e) =>
                            setRejectReasons((prev) => ({ ...prev, [u.uid]: e.target.value }))
                          }
                          placeholder="Optional rejection note (included in email if declined)"
                          className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleApprove(u)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Approve &amp; Email
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleReject(u)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          Reject &amp; Email
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => onDeleteUser(u)}
                          title={`Delete request from ${u.displayName}`}
                          aria-label={`Delete request from ${u.displayName}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 hover:bg-rose-50 disabled:opacity-60 text-rose-700 text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Role Access Matrix + Approved/Rejected Team Directory */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                Team Accounts &amp; Role Permissions ({reviewedUsers.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Staff: 2-day earnings &amp; expenses for assigned branch · Manager: weekly to 2-year
                analytics across all branches · Admin: approvals, full edit/delete, email logs.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Team Member</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3 text-right">Update Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reviewedUsers.map((u) => {
                    const isSelf = u.uid === profile.uid;
                    const curRole = roleDrafts[u.uid] || u.role;
                    const curBranch = branchDrafts[u.uid] || u.branch;
                    return (
                      <tr key={u.uid}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{u.displayName}</div>
                          <div className="font-mono text-[11px] text-slate-500">{u.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-semibold ${
                              u.status === 'approved' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {u.status === 'approved' ? 'Approved' : 'Rejected'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={isSelf}
                            value={curRole}
                            onChange={(e) => {
                              const nextRole = e.target.value as UserRole;
                              setRoleDrafts((prev) => ({ ...prev, [u.uid]: nextRole }));
                              if (nextRole === 'staff' && curBranch === 'all') {
                                setBranchDrafts((prev) => ({ ...prev, [u.uid]: 'Dhankawadi' }));
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold bg-white disabled:bg-slate-50"
                          >
                            <option value="staff">Staff</option>
                            <option value="manager">Manager</option>
                            <option value="admin">Admin / Approver</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={isSelf}
                            value={curBranch}
                            onChange={(e) =>
                              setBranchDrafts((prev) => ({
                                ...prev,
                                [u.uid]: e.target.value as BranchScope,
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold bg-white disabled:bg-slate-50"
                          >
                            <option value="Dhankawadi">Dhankawadi</option>
                            <option value="Nahre">Nahre</option>
                            {curRole !== 'staff' && <option value="all">All Branches</option>}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isSelf ? (
                            <span className="text-xs font-semibold text-slate-400">
                              Current Admin / Approver
                            </span>
                          ) : u.status === 'rejected' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyUid === u.uid}
                                onClick={() => void handleApprove(u)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyUid === u.uid}
                                onClick={() => onDeleteUser(u)}
                                title={`Delete ${u.displayName}`}
                                aria-label={`Delete ${u.displayName}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 disabled:opacity-60 text-rose-700 text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyUid === u.uid}
                                onClick={() => void handleRoleUpdate(u)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-60 text-slate-800 text-xs font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                              {u.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={busyUid === u.uid}
                                  onClick={async () => {
                                    setBusyUid(u.uid);
                                    try {
                                      await onUpdateUserRole(u, 'admin', 'all');
                                    } finally {
                                      setBusyUid(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#9D174D] hover:bg-[#831843] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  Make Approver
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyUid === u.uid}
                                onClick={() => void handleReject(u)}
                                title={`Reject / Revoke ${u.displayName}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 disabled:opacity-60 text-amber-800 text-xs font-semibold cursor-pointer"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={busyUid === u.uid}
                                onClick={() => onDeleteUser(u)}
                                title={`Delete ${u.displayName}`}
                                aria-label={`Delete ${u.displayName}`}
                                className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 disabled:opacity-60 text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Staff & Manager Data Review Feed */}
      {subView === 'submissions' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                All Filled Bookings &amp; Expenses ({submissions.length})
              </h2>
              <p className="text-xs text-slate-500">
                Every check-in and expense filled by Staff, Managers, or Admins appears here
                immediately with attribution.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter by submitter role"
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as 'all' | 'staff' | 'manager' | 'admin')
                }
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
              >
                <option value="all">All Team (Staff + Manager + Admin)</option>
                <option value="staff">Staff Only</option>
                <option value="manager">Manager Only</option>
                <option value="admin">Admin Only</option>
              </select>
              <select
                aria-label="Filter by review status"
                value={reviewFilter}
                onChange={(e) => setReviewFilter(e.target.value as 'all' | 'pending_review')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
              >
                <option value="all">All Filled Data</option>
                <option value="pending_review">Pending Review Only</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {submissions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No filled booking or expense records match the selected filters yet.
              </div>
            ) : (
              submissions.map((item) => (
                <div
                  key={`${item.kind}-${item.id}`}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900">
                      <span
                        className={`uppercase font-mono text-[11px] mr-2 ${
                          item.kind === 'booking' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {item.kind}
                      </span>
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {item.branch} · {item.date} · {item.detail}
                    </div>
                    <div className="text-xs text-slate-600">
                      Filled by <strong className="text-rose-800">{item.addedByName}</strong> (
                      <span className="uppercase">{item.addedByRole}</span>)
                      {item.updatedByName && item.updatedByName !== item.addedByName && (
                        <> · Last edited by {item.updatedByName}</>
                      )}
                      {item.reviewStatus === 'reviewed' && (
                        <span className="text-emerald-700"> · Verified by {item.reviewedBy}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-mono text-sm font-bold ${
                        item.kind === 'booking' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatINR(item.amount)}
                    </span>
                    {item.reviewStatus === 'pending_review' ? (
                      <button
                        type="button"
                        onClick={() =>
                          item.kind === 'booking'
                            ? void onMarkBookingReviewed(item.rawBooking)
                            : void onMarkExpenseReviewed(item.rawExpense)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Verified
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700">Verified</span>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          item.kind === 'booking'
                            ? onDeleteBooking(item.rawBooking)
                            : onDeleteExpense(item.rawExpense)
                        }
                        title={`Delete ${item.kind}`}
                        aria-label={`Delete ${item.title}`}
                        className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: Detailed Change & Update History */}
      {subView === 'changes' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              All Updates &amp; Changes Feed
            </h2>
            <p className="text-xs text-slate-500">
              Immutable field-by-field history of check-ins, edits, check-outs, expenses, and role
              approvals.
            </p>
          </div>
          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {activityLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No updates or changes recorded yet.
              </div>
            ) : (
              activityLogs.map((log) => (
                <div key={log.id} className="p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono text-rose-800 mr-2">{log.action}</span>
                      {log.summary}
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {log.createdAt ? log.createdAt.slice(0, 16).replace('T', ' ') : ''}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Actor: <strong>{log.actorName}</strong> ({log.actorRole}) · Branch: {log.branch}
                  </div>
                  {log.changes.length > 0 && (
                    <div className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                      {log.changes.join(' · ')}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: Approval Email Notifications Log */}
      {subView === 'emails' && isAdmin && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Approval Status Email Notifications Log
            </h2>
            <p className="text-xs text-slate-500">
              Tracks every automated email triggered for signup requests, approvals, rejections, and
              role updates.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Subject &amp; Delivery Detail</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {emailNotifications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">
                      No approval email notifications logged yet.
                    </td>
                  </tr>
                ) : (
                  emailNotifications.map((n) => (
                    <tr key={n.id}>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {n.createdAt ? n.createdAt.slice(0, 16).replace('T', ' ') : ''}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-rose-800 whitespace-nowrap">
                        {n.eventType}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{n.recipientName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{n.toEmail}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{n.subject}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{n.detail}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            n.status === 'sent'
                              ? 'text-emerald-700'
                              : n.status === 'failed'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {n.status === 'sent'
                            ? 'Sent'
                            : n.status === 'failed'
                            ? 'Failed'
                            : 'Logged (Configure SMTP)'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
