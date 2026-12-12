import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import type {
  ActivityLog,
  Branch,
  BranchScope,
  CustomerBooking,
  DailyExpense,
  EmailNotification,
  ExpenseCategory,
  ExpenseMode,
  Language,
  NavTab,
  ReportPeriod,
  RequestedRole,
  UserProfile,
  UserRole,
} from './types/lodge';
import {
  approveUserRequest,
  checkoutCustomerBooking,
  createCustomerBooking,
  createDailyExpense,
  deleteCustomerBooking,
  deleteDailyExpense,
  deleteUserAccount,
  ensureBootstrappedAdmin,
  markBookingReviewed,
  markExpenseReviewed,
  rejectUserRequest,
  submitSignupRequest,
  subscribeToActivityLogs,
  subscribeToAllUsers,
  subscribeToCustomers,
  subscribeToEmailNotifications,
  subscribeToExpenses,
  subscribeToMyProfile,
  updateCustomerBooking,
  updateUserRoleOrBranch,
  type SaveCustomerPayload,
} from './services/lodgeApi';
import { canAccessTab } from './utils/lodgeLogic';
import { AuthGate } from './components/AuthGate';
import { SidebarLayout } from './components/SidebarLayout';
import { DashboardTab } from './components/DashboardTab';
import { CheckInForm } from './components/CheckInForm';
import { CustomersTab } from './components/CustomersTab';
import { RoomsTab } from './components/RoomsTab';
import { ExpensesTab } from './components/ExpensesTab';
import { ReportsTab } from './components/ReportsTab';
import { ReviewDashboardTab } from './components/ReviewDashboardTab';
import { DeleteConfirmModal, ReceiptModal } from './components/Modals';

interface ToastState {
  message: string;
  ok: boolean;
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedBranch, setSelectedBranch] = useState<BranchScope>('all');
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [lang, setLang] = useState<Language>('en');

  const [customers, setCustomers] = useState<CustomerBooking[]>([]);
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [emailNotifications, setEmailNotifications] = useState<EmailNotification[]>([]);

  const [editingBooking, setEditingBooking] = useState<CustomerBooking | null>(null);
  const [preselectedBranch, setPreselectedBranch] = useState<Branch | null>(null);
  const [preselectedRoom, setPreselectedRoom] = useState<string | null>(null);
  const [receiptBooking, setReceiptBooking] = useState<CustomerBooking | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'booking'; item: CustomerBooking }
    | { kind: 'expense'; item: DailyExpense }
    | { kind: 'user'; item: UserProfile }
    | null
  >(null);

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, ok = true) => {
    setToast({ message, ok });
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(id);
  }, [toast]);

  // 1. Firebase Auth state listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setProfile(null);
        setProfileLoading(false);
        setCustomers([]);
        setExpenses([]);
        setActivityLogs([]);
        setAllUsers([]);
        setEmailNotifications([]);
      }
    });
    return unsub;
  }, []);

  // 2. Profile bootstrap & live subscription for one-time approval status
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let active = true;
    let unsubProfile: (() => void) | null = null;

    setProfileLoading(true);
    ensureBootstrappedAdmin(firebaseUser)
      .then(() => {
        if (!active) return;
        unsubProfile = subscribeToMyProfile(firebaseUser.uid, (nextProfile) => {
          setProfile(nextProfile);
          setProfileLoading(false);
          if (nextProfile?.status === 'approved') {
            if (nextProfile.role === 'staff') {
              setSelectedBranch(nextProfile.branch);
              setPeriod('2days');
            }
          }
        });
      })
      .catch((err) => {
        if (!active) return;
        setProfileLoading(false);
        showToast(err instanceof Error ? err.message : 'Unable to load account profile.', false);
      });

    return () => {
      active = false;
      if (unsubProfile) unsubProfile();
    };
  }, [authReady, firebaseUser]);

  // 3. Operational Firestore subscriptions (strictly gated on approved status)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile || profile.status !== 'approved') return;

    const unsubs: Array<() => void> = [
      subscribeToCustomers(profile, setCustomers),
      subscribeToExpenses(profile, setExpenses),
      subscribeToActivityLogs(profile, setActivityLogs),
    ];

    if (profile.role === 'admin') {
      unsubs.push(subscribeToAllUsers(setAllUsers));
      unsubs.push(subscribeToEmailNotifications(setEmailNotifications));
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, firebaseUser, profile?.uid, profile?.status, profile?.role, profile?.branch]);

  // Guard tab access if role changes
  useEffect(() => {
    if (profile && !canAccessTab(profile.role, activeTab)) {
      setActiveTab('dashboard');
    }
  }, [profile, activeTab]);

  const pendingApprovalCount = useMemo(
    () => allUsers.filter((u) => u.status === 'pending').length,
    [allUsers]
  );

  const pendingReviewCount = useMemo(
    () =>
      customers.filter((c) => c.addedByRole !== 'admin' && c.reviewStatus === 'pending_review')
        .length +
      expenses.filter((e) => e.addedByRole !== 'admin' && e.reviewStatus === 'pending_review')
        .length,
    [customers, expenses]
  );

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('dashboard');
    setEditingBooking(null);
  };

  const handleSubmitSignupRequest = async (
    displayName: string,
    requestedRole: RequestedRole,
    branch: BranchScope,
    isResubmit: boolean
  ) => {
    if (!firebaseUser) return;
    const res = await submitSignupRequest(
      firebaseUser,
      displayName,
      requestedRole,
      branch,
      isResubmit
    );
    showToast(
      res.emailStatus === 'sent'
        ? 'Approval request submitted and Admin notified by email.'
        : 'Approval request submitted for Admin review.'
    );
  };

  const handleSaveBooking = async (
    payload: SaveCustomerPayload,
    editing: CustomerBooking | null
  ) => {
    if (!profile) return;
    if (editing) {
      await updateCustomerBooking(profile, editing, payload);
      showToast(`Updated booking ${editing.receipt_no}`);
    } else {
      await createCustomerBooking(profile, payload, customers.length);
      showToast(`Checked in ${payload.name} to Room ${payload.room}`);
    }
    setEditingBooking(null);
    setPreselectedBranch(null);
    setPreselectedRoom(null);
    setActiveTab('customers');
  };

  const handleCheckout = async (booking: CustomerBooking) => {
    if (!profile) return;
    await checkoutCustomerBooking(profile, booking);
    showToast(`Room ${booking.room} checked out and marked vacant.`);
  };

  const handleConfirmDelete = async () => {
    if (!profile || !deleteTarget) return;
    try {
      if (deleteTarget.kind === 'booking') {
        await deleteCustomerBooking(profile, deleteTarget.item);
        showToast(`Deleted booking ${deleteTarget.item.receipt_no}.`);
      } else if (deleteTarget.kind === 'expense') {
        await deleteDailyExpense(profile, deleteTarget.item);
        showToast(`Deleted ${deleteTarget.item.category} expense.`);
      } else {
        await deleteUserAccount(profile, deleteTarget.item);
        showToast(`Deleted ${deleteTarget.item.displayName} from user list.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete record.', false);
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleAddExpense = async (payload: {
    date: string;
    branch: Branch;
    category: ExpenseCategory;
    description: string;
    mode: ExpenseMode;
    amount: number;
  }) => {
    if (!profile) return;
    await createDailyExpense(profile, payload);
    showToast('Daily expense saved to database.');
  };

  const handleApproveUser = async (
    target: UserProfile,
    role: UserRole,
    branch: BranchScope
  ) => {
    if (!profile) return;
    const res = await approveUserRequest(profile, target, role, branch);
    showToast(
      res.emailStatus === 'sent'
        ? `Approved ${target.displayName} and emailed status update.`
        : `Approved ${target.displayName} (${role.toUpperCase()}). Email notification logged.`
    );
  };

  const handleRejectUser = async (target: UserProfile, reason: string) => {
    if (!profile) return;
    const res = await rejectUserRequest(profile, target, reason);
    showToast(
      res.emailStatus === 'sent'
        ? `Declined ${target.displayName} and emailed notification.`
        : `Declined ${target.displayName}. Notification logged.`
    );
  };

  const handleUpdateUserRole = async (
    target: UserProfile,
    role: UserRole,
    branch: BranchScope
  ) => {
    if (!profile) return;
    await updateUserRoleOrBranch(profile, target, role, branch);
    showToast(`Updated ${target.displayName} to ${role.toUpperCase()} (${branch}).`);
  };

  const handleImportRows = async (
    importedBookings: SaveCustomerPayload[],
    importedExpenses: Array<{
      date: string;
      branch: Branch;
      category: ExpenseCategory;
      description: string;
      mode: ExpenseMode;
      amount: number;
    }>
  ) => {
    if (!profile) return;
    let bCount = 0;
    let eCount = 0;
    for (const b of importedBookings) {
      await createCustomerBooking(profile, b, customers.length + bCount);
      bCount++;
    }
    for (const ex of importedExpenses) {
      await createDailyExpense(profile, ex);
      eCount++;
    }
    showToast(`Imported ${bCount} bookings and ${eCount} expenses into Firestore.`);
  };

  if (!authReady || profileLoading || !firebaseUser || !profile || profile.status !== 'approved') {
    return (
      <>
        {toast && (
          <div
            role="status"
            className={`fixed top-4 right-4 z-[60] px-4 py-3 rounded-xl text-white text-xs font-semibold shadow-lg ${
              toast.ok ? 'bg-emerald-700' : 'bg-rose-700'
            }`}
          >
            {toast.message}
          </div>
        )}
        <AuthGate
          firebaseUser={firebaseUser}
          profile={profile}
          loading={!authReady || (Boolean(firebaseUser) && profileLoading)}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onSubmitRequest={handleSubmitSignupRequest}
        />
      </>
    );
  }

  return (
    <>
      {toast && (
        <div
          role="status"
          className={`fixed top-4 right-4 z-[60] px-4 py-3 rounded-xl text-white text-xs font-semibold shadow-lg ${
            toast.ok ? 'bg-emerald-700' : 'bg-rose-700'
          }`}
        >
          {toast.message}
        </div>
      )}

      <SidebarLayout
        profile={profile}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab !== 'entry') {
            setEditingBooking(null);
            setPreselectedBranch(null);
            setPreselectedRoom(null);
          }
          setActiveTab(tab);
        }}
        selectedBranch={selectedBranch}
        onSelectBranch={setSelectedBranch}
        lang={lang}
        onToggleLang={() => {
          const next = lang === 'en' ? 'mr' : 'en';
          setLang(next);
          showToast(next === 'mr' ? 'मराठी भाषा सक्रिय केली' : 'Switched to English');
        }}
        onSignOut={() => void handleSignOut()}
        pendingApprovalCount={pendingApprovalCount}
        pendingReviewCount={pendingReviewCount}
      >
        {activeTab === 'dashboard' && (
          <DashboardTab
            profile={profile}
            selectedBranch={selectedBranch}
            period={period}
            onPeriodChange={setPeriod}
            customers={customers}
            expenses={expenses}
            onCheckout={handleCheckout}
            onNavigateReview={() => setActiveTab('review')}
            pendingApprovalCount={pendingApprovalCount}
            pendingReviewCount={pendingReviewCount}
          />
        )}

        {activeTab === 'entry' && (
          <CheckInForm
            profile={profile}
            lang={lang}
            customers={customers}
            editingBooking={editingBooking}
            preselectedBranch={preselectedBranch}
            preselectedRoom={preselectedRoom}
            onCancelEdit={() => {
              setEditingBooking(null);
              setPreselectedBranch(null);
              setPreselectedRoom(null);
            }}
            onSave={handleSaveBooking}
          />
        )}

        {activeTab === 'customers' && (
          <CustomersTab
            profile={profile}
            selectedBranch={selectedBranch}
            customers={customers}
            onOpenReceipt={setReceiptBooking}
            onEdit={(booking) => {
              setEditingBooking(booking);
              setActiveTab('entry');
            }}
            onCheckout={handleCheckout}
            onDelete={(item) => setDeleteTarget({ kind: 'booking', item })}
          />
        )}

        {activeTab === 'rooms' && (
          <RoomsTab
            profile={profile}
            selectedBranch={selectedBranch}
            lang={lang}
            customers={customers}
            onQuickBook={(br, rm) => {
              setEditingBooking(null);
              setPreselectedBranch(br);
              setPreselectedRoom(rm);
              setActiveTab('entry');
            }}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpensesTab
            profile={profile}
            selectedBranch={selectedBranch}
            period={period}
            onPeriodChange={setPeriod}
            lang={lang}
            expenses={expenses}
            onAddExpense={handleAddExpense}
            onDeleteExpense={(item) => setDeleteTarget({ kind: 'expense', item })}
          />
        )}

        {activeTab === 'reports' && profile.role !== 'staff' && (
          <ReportsTab
            profile={profile}
            selectedBranch={selectedBranch}
            period={period}
            onPeriodChange={setPeriod}
            lang={lang}
            customers={customers}
            expenses={expenses}
            activityLogs={activityLogs}
            onImportRows={handleImportRows}
            onToast={showToast}
          />
        )}

        {activeTab === 'review' && profile.role !== 'staff' && (
          <ReviewDashboardTab
            profile={profile}
            users={allUsers}
            customers={customers}
            expenses={expenses}
            activityLogs={activityLogs}
            emailNotifications={emailNotifications}
            onApproveUser={handleApproveUser}
            onRejectUser={handleRejectUser}
            onUpdateUserRole={handleUpdateUserRole}
            onDeleteUser={(item) => setDeleteTarget({ kind: 'user', item })}
            onMarkBookingReviewed={async (b) => {
              await markBookingReviewed(profile, b);
              showToast(`Marked booking ${b.receipt_no} as verified.`);
            }}
            onMarkExpenseReviewed={async (e) => {
              await markExpenseReviewed(profile, e);
              showToast(`Marked ${e.category} expense as verified.`);
            }}
            onDeleteBooking={(item) => setDeleteTarget({ kind: 'booking', item })}
            onDeleteExpense={(item) => setDeleteTarget({ kind: 'expense', item })}
          />
        )}
      </SidebarLayout>

      <ReceiptModal booking={receiptBooking} onClose={() => setReceiptBooking(null)} />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'booking'
            ? 'Delete Booking Record'
            : deleteTarget?.kind === 'expense'
            ? 'Delete Expense Record'
            : 'Delete User Account'
        }
        message={
          deleteTarget?.kind === 'booking'
            ? `Permanently delete booking ${deleteTarget.item.receipt_no} for ${deleteTarget.item.name} (Room ${deleteTarget.item.room}, ${deleteTarget.item.branch})?`
            : deleteTarget?.kind === 'expense'
            ? `Permanently delete ${deleteTarget.item.category} expense of ₹${deleteTarget.item.amount} (${deleteTarget.item.date})?`
            : deleteTarget?.kind === 'user'
            ? `Permanently remove ${deleteTarget.item.displayName} (${deleteTarget.item.email}) from the portal user list? Their portal access will be revoked immediately.`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
