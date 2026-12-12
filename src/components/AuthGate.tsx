import React, { useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Building2,
  CheckCircle2,
  Clock,
  LogOut,
  MailCheck,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { BLOSSOM_LOGO_DATA_URI } from '../assets/blossomLogo';
import type { BranchScope, RequestedRole, UserProfile } from '../types/lodge';
import { BRANCH_INFO } from '../utils/lodgeLogic';

interface AuthGateProps {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSubmitRequest: (
    displayName: string,
    requestedRole: RequestedRole,
    branch: BranchScope,
    isResubmit: boolean
  ) => Promise<void>;
}

export function AuthGate({
  firebaseUser,
  profile,
  loading,
  onGoogleSignIn,
  onSignOut,
  onSubmitRequest,
}: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(
    profile?.displayName || firebaseUser?.displayName || ''
  );
  const [requestedRole, setRequestedRole] = useState<RequestedRole>(
    profile?.requestedRole || 'staff'
  );
  const [branch, setBranch] = useState<BranchScope>(
    profile?.branch && profile.branch !== 'all' ? profile.branch : 'Dhankawadi'
  );
  const [resubmitMode, setResubmitMode] = useState(false);

  const handleSignInClick = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with Google. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = (displayName || firebaseUser?.displayName || '').trim();
    if (!trimmed) {
      setAuthError('Please enter your full name.');
      return;
    }
    setAuthError(null);
    setSubmitting(true);
    try {
      const effectiveBranch: BranchScope =
        requestedRole === 'staff' && branch === 'all' ? 'Dhankawadi' : branch;
      await onSubmitRequest(trimmed, requestedRole, effectiveBranch, Boolean(profile));
      setResubmitMode(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not submit access request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF9FA] flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <img
            src={BLOSSOM_LOGO_DATA_URI}
            alt="Blossom Inn Lodge"
            className="w-16 h-16 mx-auto rounded-xl object-contain"
          />
          <div className="space-y-2">
            <div className="h-4 bg-slate-100 rounded w-40 mx-auto animate-pulse" />
            <div className="h-3 bg-slate-100 rounded w-56 mx-auto animate-pulse" />
          </div>
          <p className="text-xs text-slate-500">Verifying account and approval status…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF9FA] flex flex-col lg:grid lg:grid-cols-12">
      {/* Compact Mobile Brand Header (hidden on lg+) */}
      <header className="lg:hidden bg-[#4A0D29] text-white px-5 py-4 flex items-center gap-3">
        <div className="bg-white rounded-lg p-1 shrink-0">
          <img
            src={BLOSSOM_LOGO_DATA_URI}
            alt="Blossom Inn Lodge Logo"
            className="w-9 h-9 object-contain"
          />
        </div>
        <div>
          <div className="text-base font-bold tracking-tight leading-tight text-white">
            Blossom Inn Lodge
          </div>
          <div className="text-[11px] text-pink-200 font-medium">
            Dhankawadi &amp; Nahre Management Portal
          </div>
        </div>
      </header>

      {/* Left Brand Panel (below sign-in card on mobile, left 5 cols on desktop) */}
      <aside className="order-2 lg:order-1 lg:col-span-5 bg-[#4A0D29] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div className="space-y-8">
          <div className="hidden lg:flex items-center gap-3.5">
            <div className="bg-white rounded-xl p-1.5 shrink-0">
              <img
                src={BLOSSOM_LOGO_DATA_URI}
                alt="Blossom Inn Lodge Logo"
                className="w-11 h-11 object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">Blossom Inn Lodge</h1>
              <p className="text-xs text-pink-200 font-medium">
                Dhankawadi &amp; Nahre Management Portal
              </p>
            </div>
          </div>

          <div className="space-y-3 lg:pt-4">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-white">
              Branch operations, guest check-ins, and audited financials in one place.
            </h2>
            <p className="text-sm text-pink-100/85 leading-relaxed max-w-md">
              Secured with Firebase cloud persistence, one-time Admin approval for new staff and
              manager signups, automatic email status updates, and branch-scoped financial controls.
            </p>
          </div>

          <div className="space-y-4 pt-4 border-t border-white/15 text-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">One-Time Admin Approval</div>
                <p className="text-xs text-pink-100/75 mt-0.5">
                  New staff and manager accounts await a single Admin sign-off before accessing
                  lodge records.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MailCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">Email Alerts &amp; Change Audit</div>
                <p className="text-xs text-pink-100/75 mt-0.5">
                  Approval status emails and full field-level tracking for every booking, edit, and
                  daily expense.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Building2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">Role-Based Financial Windows</div>
                <p className="text-xs text-pink-100/75 mt-0.5">
                  Staff see a 2-day operational window; Managers &amp; Admins review weekly,
                  monthly, 6-month, 1-year, and 2-year ledgers.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-8 mt-8 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-pink-100/80">
          <div>
            <div className="font-semibold text-white">Dhankawadi Branch</div>
            <div className="mt-0.5">16 Lodge Rooms</div>
            <div className="mt-0.5 font-mono text-[11px] text-pink-200/90 whitespace-nowrap">
              {BRANCH_INFO.Dhankawadi.phone}
            </div>
          </div>
          <div>
            <div className="font-semibold text-white">Nahre Branch</div>
            <div className="mt-0.5">22 Total Rooms (17 Lodge + 5 PG · 17 Beds)</div>
            <div className="mt-0.5 font-mono text-[11px] text-pink-200/90 whitespace-nowrap">
              {BRANCH_INFO.Nahre.phone}
            </div>
          </div>
        </div>
      </aside>

      {/* Right Interactive Auth / Approval Panel (first on mobile) */}
      <main className="order-1 lg:order-2 lg:col-span-7 flex items-center justify-center p-5 sm:p-10 lg:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          {/* State 1: Signed Out */}
          {!firebaseUser && (
            <>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Sign in to the portal
                </h2>
                <p className="text-sm text-slate-500">
                  Use your Google account to sign in as an approved team member or request
                  one-time Staff / Manager access.
                </p>
              </div>

              {authError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleSignInClick}
                disabled={signingIn}
                className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-[#9D174D] hover:bg-[#831843] disabled:opacity-60 text-white font-semibold text-sm transition cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.21 0-.4-.04-.79-.11-1.18z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.17 22c2.65 0 4.88-.88 6.51-2.38l-3.17-2.48c-.88.59-2 .94-3.34.94-2.57 0-4.74-1.73-5.52-4.07H3.38v2.56C5.01 19.79 8.33 22 12.17 22z"
                  />
                  <path
                    fill="currentColor"
                    d="M6.65 14.01a5.96 5.96 0 0 1 0-3.82V7.63H3.38a9.97 9.97 0 0 0 0 8.94l3.27-2.56z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.17 5.92c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.99 14.82 2 12.17 2 8.33 2 5.01 4.21 3.38 7.63l3.27 2.56c.78-2.34 2.95-4.27 5.52-4.27z"
                  />
                </svg>
                {signingIn ? 'Opening Google Sign-In…' : 'Continue with Google'}
              </button>

              <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-500">
                <div className="font-semibold text-slate-700">How onboarding works</div>
                <ol className="space-y-1.5 list-decimal list-inside">
                  <li>Sign in with your verified Google email.</li>
                  <li>Choose Staff or Manager role and branch to send a one-time approval request.</li>
                  <li>Admin approves once — you receive an email update and instant portal access.</li>
                </ol>
              </div>
            </>
          )}

          {/* State 2: Signed In, New Signup Request OR Re-submitting after Rejection */}
          {firebaseUser && (!profile || (profile.status === 'rejected' && resubmitMode)) && (
            <form onSubmit={handleRequestSubmit} className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    Request One-Time Portal Access
                  </h2>
                  <p className="text-xs text-slate-500">
                    Signed in as <span className="font-semibold text-slate-700">{firebaseUser.email}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Switch
                </button>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                  {authError}
                </div>
              )}

              <div>
                <label htmlFor="req-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  id="req-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Prem Kulkarni"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-700"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Requested Role *
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRequestedRole('staff');
                      if (branch === 'all') setBranch('Dhankawadi');
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      requestedRole === 'staff'
                        ? 'border-rose-700 bg-rose-50/70 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-bold">Staff</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Assigned branch · 2-day earnings &amp; expenses
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestedRole('manager');
                      setBranch('all');
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      requestedRole === 'manager'
                        ? 'border-rose-700 bg-rose-50/70 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-bold">Manager</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      All branches · Weekly to 2-year reports
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="req-branch" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Branch Assignment *
                </label>
                <select
                  id="req-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value as BranchScope)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-700"
                >
                  <option value="Dhankawadi">Dhankawadi Branch</option>
                  <option value="Nahre">Nahre Branch</option>
                  {requestedRole === 'manager' && (
                    <option value="all">All Branches (Dhankawadi &amp; Nahre)</option>
                  )}
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#9D174D] hover:bg-[#831843] disabled:opacity-60 text-white font-semibold text-sm transition cursor-pointer"
              >
                {submitting ? 'Sending Approval Request…' : 'Submit Request to Admin'}
              </button>
            </form>
          )}

          {/* State 3: Pending Admin Approval */}
          {firebaseUser && profile?.status === 'pending' && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Awaiting One-Time Admin Approval</h2>
                  <p className="text-xs text-slate-500">
                    Your access request has been sent to the lodge administrator.
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-sm">
                <div className="px-4 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Applicant</span>
                  <span className="font-semibold text-slate-900">{profile.displayName}</span>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Email</span>
                  <span className="font-mono text-xs text-slate-700">{profile.email}</span>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Requested Role</span>
                  <span className="font-semibold uppercase text-rose-800">{profile.requestedRole}</span>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Branch</span>
                  <span className="font-semibold text-slate-900">
                    {profile.branch === 'all' ? 'All Branches' : profile.branch}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  This page updates automatically as soon as Admin approves your account. You will
                  also receive an approval status email notification.
                </span>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          {/* State 4: Rejected */}
          {firebaseUser && profile?.status === 'rejected' && !resubmitMode && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 shrink-0">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Access Request Not Approved</h2>
                  <p className="text-xs text-slate-500">
                    Reviewed by {profile.approvedBy || 'Admin'}
                  </p>
                </div>
              </div>

              {profile.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                  <span className="font-semibold">Admin Note: </span>
                  {profile.rejectionReason}
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDisplayName(profile.displayName);
                    setRequestedRole(profile.requestedRole);
                    setBranch(profile.branch);
                    setResubmitMode(true);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#9D174D] hover:bg-[#831843] text-white text-sm font-semibold transition cursor-pointer"
                >
                  Edit &amp; Re-Submit Request
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
