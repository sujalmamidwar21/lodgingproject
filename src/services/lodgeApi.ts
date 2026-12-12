import type { User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  ActivityAction,
  ActivityLog,
  Branch,
  BranchScope,
  CustomerBooking,
  DailyExpense,
  EmailDeliveryStatus,
  EmailEventType,
  EmailNotification,
  ExpenseCategory,
  ExpenseMode,
  RequestedRole,
  StayType,
  UserProfile,
  UserRole,
} from '../types/lodge';
import { OperationType, handleFirestoreError } from '../utils/firestoreError';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  computeBookingDiff,
  formatINR,
  generateReceiptNo,
} from '../utils/lodgeLogic';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return '';
}

function docToUserProfile(id: string, data: Record<string, unknown>): UserProfile {
  return {
    uid: String(data.uid || id),
    email: String(data.email || ''),
    displayName: String(data.displayName || 'User'),
    requestedRole: (data.requestedRole === 'manager' ? 'manager' : 'staff') as RequestedRole,
    role: (data.role === 'admin' || data.role === 'manager' ? data.role : 'staff') as UserRole,
    branch: (data.branch === 'Dhankawadi' || data.branch === 'Nahre' ? data.branch : 'all') as BranchScope,
    status: (data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending'),
    rejectionReason: String(data.rejectionReason || ''),
    approvedBy: String(data.approvedBy || ''),
    approvedAt: String(data.approvedAt || ''),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToCustomer(id: string, data: Record<string, unknown>): CustomerBooking {
  const oyo = Number(data.oyo || 0);
  const upi = Number(data.upi || 0);
  const cash = Number(data.cash || 0);
  const other = Number(data.other || 0);
  return {
    id,
    receipt_no: String(data.receipt_no || ''),
    branch: (data.branch === 'Nahre' ? 'Nahre' : 'Dhankawadi') as Branch,
    name: String(data.name || ''),
    mobile: String(data.mobile || ''),
    aadhaar_last4: String(data.aadhaar_last4 || '0000'),
    address: String(data.address || ''),
    room: String(data.room || ''),
    stay_type: (data.stay_type === '3hr' ? '3hr' : 'full_day') as StayType,
    check_in: String(data.check_in || ''),
    check_out: String(data.check_out || ''),
    guests: Number(data.guests || 1),
    oyo,
    upi,
    cash,
    other,
    other_note: String(data.other_note || ''),
    total: Number(data.total ?? oyo + upi + cash + other),
    checked_out: Boolean(data.checked_out),
    addedByUid: String(data.addedByUid || ''),
    addedByName: String(data.addedByName || ''),
    addedByRole: (data.addedByRole === 'admin' || data.addedByRole === 'manager' ? data.addedByRole : 'staff') as UserRole,
    updatedByUid: String(data.updatedByUid || ''),
    updatedByName: String(data.updatedByName || ''),
    updatedByRole: (data.updatedByRole === 'admin' || data.updatedByRole === 'manager' ? data.updatedByRole : 'staff') as UserRole,
    reviewStatus: data.reviewStatus === 'reviewed' ? 'reviewed' : 'pending_review',
    reviewedBy: String(data.reviewedBy || ''),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToExpense(id: string, data: Record<string, unknown>): DailyExpense {
  return {
    id,
    date: String(data.date || ''),
    branch: (data.branch === 'Nahre' ? 'Nahre' : 'Dhankawadi') as Branch,
    category: (data.category as ExpenseCategory) || 'Other',
    description: String(data.description || ''),
    mode: (data.mode as ExpenseMode) || 'Cash',
    amount: Number(data.amount || 0),
    addedByUid: String(data.addedByUid || ''),
    addedByName: String(data.addedByName || ''),
    addedByRole: (data.addedByRole === 'admin' || data.addedByRole === 'manager' ? data.addedByRole : 'staff') as UserRole,
    reviewStatus: data.reviewStatus === 'reviewed' ? 'reviewed' : 'pending_review',
    reviewedBy: String(data.reviewedBy || ''),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToActivityLog(id: string, data: Record<string, unknown>): ActivityLog {
  return {
    id,
    action: (data.action as ActivityAction) || 'CREATE',
    entityType: (data.entityType === 'expense' || data.entityType === 'user' ? data.entityType : 'customer'),
    entityId: String(data.entityId || ''),
    branch: (data.branch === 'Dhankawadi' || data.branch === 'Nahre' ? data.branch : 'all') as BranchScope,
    actorUid: String(data.actorUid || ''),
    actorName: String(data.actorName || ''),
    actorRole: (data.actorRole as ActivityLog['actorRole']) || 'staff',
    summary: String(data.summary || ''),
    changes: Array.isArray(data.changes) ? data.changes.map(String) : [],
    createdAt: tsToIso(data.createdAt),
  };
}

function docToEmailNotification(id: string, data: Record<string, unknown>): EmailNotification {
  return {
    id,
    toEmail: String(data.toEmail || ''),
    recipientName: String(data.recipientName || ''),
    eventType: (data.eventType as EmailEventType) || 'SIGNUP_REQUEST',
    subject: String(data.subject || ''),
    status: (data.status as EmailDeliveryStatus) || 'logged_smtp_not_configured',
    detail: String(data.detail || ''),
    triggeredByUid: String(data.triggeredByUid || ''),
    triggeredByName: String(data.triggeredByName || ''),
    createdAt: tsToIso(data.createdAt),
  };
}

async function appendActivityLog(params: {
  action: ActivityAction;
  entityType: 'customer' | 'expense' | 'user';
  entityId: string;
  branch: BranchScope;
  actorUid: string;
  actorName: string;
  actorRole: UserRole | 'pending';
  summary: string;
  changes?: string[];
}) {
  const path = 'activityLogs';
  try {
    await addDoc(collection(db, path), {
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId.slice(0, 128),
      branch: params.branch,
      actorUid: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      actorRole: params.actorRole,
      summary: params.summary.slice(0, 350),
      changes: (params.changes || []).slice(0, 15).map((c) => c.slice(0, 240)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function dispatchApprovalEmail(params: {
  toEmail: string;
  recipientName: string;
  eventType: EmailEventType;
  role: string;
  branch: string;
  rejectionReason?: string;
  actorUid: string;
  actorName: string;
}): Promise<{ status: EmailDeliveryStatus; detail: string; subject: string }> {
  let status: EmailDeliveryStatus = 'logged_smtp_not_configured';
  let detail = 'Notification recorded.';
  let subject = `Blossom Inn Lodge — ${params.eventType}`;
  let resolvedToEmail = params.toEmail;

  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      const resp = await fetch('/api/notifications/approval-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          toEmail: params.toEmail,
          recipientName: params.recipientName,
          eventType: params.eventType,
          role: params.role,
          branch: params.branch,
          rejectionReason: params.rejectionReason || '',
          actorName: params.actorName,
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          status?: EmailDeliveryStatus;
          detail?: string;
          subject?: string;
          toEmail?: string;
        };
        if (json.status) status = json.status;
        if (json.detail) detail = json.detail;
        if (json.subject) subject = json.subject;
        if (json.toEmail) resolvedToEmail = json.toEmail;
      } else {
        status = 'failed';
        detail = `Email API returned HTTP ${resp.status}`;
      }
    }
  } catch (err) {
    status = 'failed';
    detail = err instanceof Error ? err.message.slice(0, 200) : 'Email dispatch failed';
  }

  const notifPath = 'emailNotifications';
  try {
    await addDoc(collection(db, notifPath), {
      toEmail: resolvedToEmail.slice(0, 200),
      recipientName: params.recipientName.slice(0, 120),
      eventType: params.eventType,
      subject: subject.slice(0, 200),
      status,
      detail: detail.slice(0, 350),
      triggeredByUid: params.actorUid,
      triggeredByName: params.actorName.slice(0, 120),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, notifPath);
  }

  return { status, detail, subject };
}

export async function ensureBootstrappedAdmin(fbUser: FirebaseUser): Promise<UserProfile | null> {
  const path = `users/${fbUser.uid}`;
  try {
    const ref = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return docToUserProfile(snap.id, snap.data() as Record<string, unknown>);
    }

    const email = (fbUser.email || '').toLowerCase();
    if (email === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified) {
      const displayName = (fbUser.displayName || 'Sujal (Admin)').trim().slice(0, 120);
      const nowIso = new Date().toISOString();
      await setDoc(ref, {
        uid: fbUser.uid,
        email: fbUser.email || BOOTSTRAPPED_ADMIN_EMAIL,
        displayName,
        requestedRole: 'manager',
        role: 'admin',
        branch: 'all',
        status: 'approved',
        rejectionReason: '',
        approvedBy: 'System Bootstrap',
        approvedAt: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created = await getDoc(ref);
      return created.exists()
        ? docToUserProfile(created.id, created.data() as Record<string, unknown>)
        : null;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToMyProfile(
  uid: string,
  onChange: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
      } else {
        onChange(docToUserProfile(snap.id, snap.data() as Record<string, unknown>));
      }
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export async function submitSignupRequest(
  fbUser: FirebaseUser,
  displayName: string,
  requestedRole: RequestedRole,
  branch: BranchScope,
  isResubmit: boolean
): Promise<{ emailStatus: EmailDeliveryStatus; emailDetail: string }> {
  const safeName = displayName.trim().slice(0, 120);
  const assignedBranch: BranchScope = requestedRole === 'staff' && branch === 'all' ? 'Dhankawadi' : branch;
  const path = `users/${fbUser.uid}`;

  try {
    const ref = doc(db, 'users', fbUser.uid);
    if (isResubmit) {
      await updateDoc(ref, {
        displayName: safeName,
        requestedRole,
        role: requestedRole,
        branch: assignedBranch,
        status: 'pending',
        rejectionReason: '',
        approvedBy: '',
        approvedAt: '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: safeName,
        requestedRole,
        role: requestedRole,
        branch: assignedBranch,
        status: 'pending',
        rejectionReason: '',
        approvedBy: '',
        approvedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isResubmit ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  await appendActivityLog({
    action: 'SIGNUP_REQUEST',
    entityType: 'user',
    entityId: fbUser.uid,
    branch: assignedBranch,
    actorUid: fbUser.uid,
    actorName: safeName,
    actorRole: 'pending',
    summary: `${safeName} (${fbUser.email}) requested ${requestedRole.toUpperCase()} access for ${assignedBranch === 'all' ? 'All Branches' : assignedBranch}`,
    changes: [`Requested Role: ${requestedRole}`, `Requested Branch: ${assignedBranch}`],
  });

  const emailRes = await dispatchApprovalEmail({
    toEmail: BOOTSTRAPPED_ADMIN_EMAIL,
    recipientName: safeName,
    eventType: 'SIGNUP_REQUEST',
    role: requestedRole,
    branch: assignedBranch,
    actorUid: fbUser.uid,
    actorName: safeName,
  });

  return { emailStatus: emailRes.status, emailDetail: emailRes.detail };
}

export async function approveUserRequest(
  admin: UserProfile,
  target: UserProfile,
  assignedRole: UserRole,
  assignedBranch: BranchScope
): Promise<{ emailStatus: EmailDeliveryStatus; emailDetail: string }> {
  const finalBranch: BranchScope =
    assignedRole === 'staff' && assignedBranch === 'all' ? 'Dhankawadi' : assignedBranch;
  const path = `users/${target.uid}`;
  try {
    await updateDoc(doc(db, 'users', target.uid), {
      role: assignedRole,
      branch: finalBranch,
      status: 'approved',
      rejectionReason: '',
      approvedBy: admin.displayName,
      approvedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendActivityLog({
    action: 'USER_APPROVED',
    entityType: 'user',
    entityId: target.uid,
    branch: finalBranch,
    actorUid: admin.uid,
    actorName: admin.displayName,
    actorRole: admin.role,
    summary: `Approved ${target.displayName} (${target.email}) as ${assignedRole.toUpperCase()} (${finalBranch})`,
    changes: [
      `Status: ${target.status} -> approved`,
      `Role: ${target.role} -> ${assignedRole}`,
      `Branch: ${target.branch} -> ${finalBranch}`,
    ],
  });

  const emailRes = await dispatchApprovalEmail({
    toEmail: target.email,
    recipientName: target.displayName,
    eventType: 'APPROVED',
    role: assignedRole,
    branch: finalBranch,
    actorUid: admin.uid,
    actorName: admin.displayName,
  });

  return { emailStatus: emailRes.status, emailDetail: emailRes.detail };
}

export async function rejectUserRequest(
  admin: UserProfile,
  target: UserProfile,
  reason: string
): Promise<{ emailStatus: EmailDeliveryStatus; emailDetail: string }> {
  const cleanReason = reason.trim().slice(0, 300);
  const path = `users/${target.uid}`;
  try {
    await updateDoc(doc(db, 'users', target.uid), {
      status: 'rejected',
      rejectionReason: cleanReason,
      approvedBy: admin.displayName,
      approvedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendActivityLog({
    action: 'USER_REJECTED',
    entityType: 'user',
    entityId: target.uid,
    branch: target.branch,
    actorUid: admin.uid,
    actorName: admin.displayName,
    actorRole: admin.role,
    summary: `Rejected access request for ${target.displayName} (${target.email})${cleanReason ? ` — ${cleanReason}` : ''}`,
    changes: [`Status: ${target.status} -> rejected`, ...(cleanReason ? [`Reason: ${cleanReason}`] : [])],
  });

  const emailRes = await dispatchApprovalEmail({
    toEmail: target.email,
    recipientName: target.displayName,
    eventType: 'REJECTED',
    role: target.requestedRole,
    branch: target.branch,
    rejectionReason: cleanReason,
    actorUid: admin.uid,
    actorName: admin.displayName,
  });

  return { emailStatus: emailRes.status, emailDetail: emailRes.detail };
}

export async function updateUserRoleOrBranch(
  admin: UserProfile,
  target: UserProfile,
  newRole: UserRole,
  newBranch: BranchScope
): Promise<{ emailStatus: EmailDeliveryStatus; emailDetail: string }> {
  const finalBranch: BranchScope =
    newRole === 'staff' && newBranch === 'all' ? 'Dhankawadi' : newBranch;
  const path = `users/${target.uid}`;
  try {
    await updateDoc(doc(db, 'users', target.uid), {
      role: newRole,
      branch: finalBranch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendActivityLog({
    action: 'ROLE_UPDATED',
    entityType: 'user',
    entityId: target.uid,
    branch: finalBranch,
    actorUid: admin.uid,
    actorName: admin.displayName,
    actorRole: admin.role,
    summary: `Updated ${target.displayName} assignment to ${newRole.toUpperCase()} (${finalBranch})`,
    changes: [`Role: ${target.role} -> ${newRole}`, `Branch: ${target.branch} -> ${finalBranch}`],
  });

  const emailRes = await dispatchApprovalEmail({
    toEmail: target.email,
    recipientName: target.displayName,
    eventType: 'ROLE_UPDATED',
    role: newRole,
    branch: finalBranch,
    actorUid: admin.uid,
    actorName: admin.displayName,
  });

  return { emailStatus: emailRes.status, emailDetail: emailRes.detail };
}

export async function deleteUserAccount(
  admin: UserProfile,
  target: UserProfile
): Promise<void> {
  if (target.uid === admin.uid) {
    throw new Error('You cannot delete your own active Admin account.');
  }
  const path = `users/${target.uid}`;
  try {
    await deleteDoc(doc(db, 'users', target.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendActivityLog({
    action: 'DELETE',
    entityType: 'user',
    entityId: target.uid,
    branch: target.branch,
    actorUid: admin.uid,
    actorName: admin.displayName,
    actorRole: admin.role,
    summary: `Deleted user ${target.displayName} (${target.email}) from portal list`,
    changes: [`Removed ${target.role.toUpperCase()} (${target.status})`],
  });
}

export interface SaveCustomerPayload {
  branch: Branch;
  name: string;
  mobile: string;
  aadhaar_last4: string;
  address: string;
  room: string;
  stay_type: StayType;
  check_in: string;
  check_out: string;
  guests: number;
  oyo: number;
  upi: number;
  cash: number;
  other: number;
  other_note: string;
}

export async function createCustomerBooking(
  profile: UserProfile,
  payload: SaveCustomerPayload,
  existingCount: number
): Promise<string> {
  const path = 'customers';
  const total = payload.oyo + payload.upi + payload.cash + payload.other;
  const receipt_no = generateReceiptNo(payload.branch, existingCount);
  const reviewStatus = profile.role === 'admin' ? 'reviewed' : 'pending_review';
  const reviewedBy = profile.role === 'admin' ? profile.displayName : '';

  let docId = '';
  try {
    const docRef = await addDoc(collection(db, path), {
      receipt_no,
      branch: payload.branch,
      name: payload.name.trim().slice(0, 120),
      mobile: payload.mobile.trim(),
      aadhaar_last4: payload.aadhaar_last4.slice(-4),
      address: payload.address.trim().slice(0, 250),
      room: payload.room.trim().slice(0, 20),
      stay_type: payload.stay_type,
      check_in: payload.check_in,
      check_out: payload.check_out,
      guests: payload.guests,
      oyo: payload.oyo,
      upi: payload.upi,
      cash: payload.cash,
      other: payload.other,
      other_note: payload.other > 0 ? payload.other_note.trim().slice(0, 160) : '',
      total,
      checked_out: false,
      addedByUid: profile.uid,
      addedByName: profile.displayName.slice(0, 120),
      addedByRole: profile.role,
      updatedByUid: profile.uid,
      updatedByName: profile.displayName.slice(0, 120),
      updatedByRole: profile.role,
      reviewStatus,
      reviewedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    docId = docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await appendActivityLog({
    action: 'CREATE',
    entityType: 'customer',
    entityId: docId,
    branch: payload.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Checked in ${payload.name.trim()} to ${payload.branch} Room ${payload.room} (${formatINR(total)})`,
    changes: [
      `Receipt: ${receipt_no}`,
      `Payment: OYO ${formatINR(payload.oyo)} · UPI ${formatINR(payload.upi)} · Cash ${formatINR(payload.cash)} · Other ${formatINR(payload.other)}`,
    ],
  });

  return docId;
}

export async function updateCustomerBooking(
  profile: UserProfile,
  prev: CustomerBooking,
  payload: SaveCustomerPayload
): Promise<void> {
  const path = `customers/${prev.id}`;
  const total = payload.oyo + payload.upi + payload.cash + payload.other;
  const cleanOtherNote = payload.other > 0 ? payload.other_note.trim().slice(0, 160) : '';
  const updates = {
    branch: payload.branch,
    name: payload.name.trim().slice(0, 120),
    mobile: payload.mobile.trim(),
    aadhaar_last4: payload.aadhaar_last4.slice(-4),
    address: payload.address.trim().slice(0, 250),
    room: payload.room.trim().slice(0, 20),
    stay_type: payload.stay_type,
    check_in: payload.check_in,
    check_out: payload.check_out,
    guests: payload.guests,
    oyo: payload.oyo,
    upi: payload.upi,
    cash: payload.cash,
    other: payload.other,
    other_note: cleanOtherNote,
    total,
    checked_out: prev.checked_out,
    reviewStatus: profile.role === 'admin' ? 'reviewed' : 'pending_review',
    reviewedBy: profile.role === 'admin' ? profile.displayName : '',
    updatedByUid: profile.uid,
    updatedByName: profile.displayName.slice(0, 120),
    updatedByRole: profile.role,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'customers', prev.id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  const diffs = computeBookingDiff(prev, {
    ...payload,
    other_note: cleanOtherNote,
    total,
  });

  await appendActivityLog({
    action: 'UPDATE',
    entityType: 'customer',
    entityId: prev.id,
    branch: payload.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Updated booking ${prev.receipt_no} for ${payload.name.trim()} (Room ${payload.room})`,
    changes: diffs.length ? diffs : ['Booking details re-saved'],
  });
}

export async function checkoutCustomerBooking(
  profile: UserProfile,
  booking: CustomerBooking
): Promise<void> {
  const path = `customers/${booking.id}`;
  try {
    await updateDoc(doc(db, 'customers', booking.id), {
      checked_out: true,
      updatedByUid: profile.uid,
      updatedByName: profile.displayName.slice(0, 120),
      updatedByRole: profile.role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendActivityLog({
    action: 'CHECKOUT',
    entityType: 'customer',
    entityId: booking.id,
    branch: booking.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Checked out ${booking.name} from ${booking.branch} Room ${booking.room}`,
    changes: ['Checked Out: false -> true'],
  });
}

export async function markBookingReviewed(
  profile: UserProfile,
  booking: CustomerBooking
): Promise<void> {
  const path = `customers/${booking.id}`;
  try {
    await updateDoc(doc(db, 'customers', booking.id), {
      reviewStatus: 'reviewed',
      reviewedBy: profile.displayName.slice(0, 120),
      updatedByUid: profile.uid,
      updatedByName: profile.displayName.slice(0, 120),
      updatedByRole: profile.role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendActivityLog({
    action: 'REVIEWED',
    entityType: 'customer',
    entityId: booking.id,
    branch: booking.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Verified booking ${booking.receipt_no} (${booking.name}, ${formatINR(booking.total)}) submitted by ${booking.addedByName}`,
    changes: ['Review Status: pending_review -> reviewed'],
  });
}

export async function deleteCustomerBooking(
  profile: UserProfile,
  booking: CustomerBooking
): Promise<void> {
  const path = `customers/${booking.id}`;
  try {
    await deleteDoc(doc(db, 'customers', booking.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendActivityLog({
    action: 'DELETE',
    entityType: 'customer',
    entityId: booking.id,
    branch: booking.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Deleted booking ${booking.receipt_no} for ${booking.name} (Room ${booking.room}, ${formatINR(booking.total)})`,
    changes: [`Removed guest record originally added by ${booking.addedByName}`],
  });
}

export async function createDailyExpense(
  profile: UserProfile,
  payload: {
    date: string;
    branch: Branch;
    category: ExpenseCategory;
    description: string;
    mode: ExpenseMode;
    amount: number;
  }
): Promise<string> {
  const path = 'expenses';
  const reviewStatus = profile.role === 'admin' ? 'reviewed' : 'pending_review';
  const reviewedBy = profile.role === 'admin' ? profile.displayName : '';

  let docId = '';
  try {
    const docRef = await addDoc(collection(db, path), {
      date: payload.date,
      branch: payload.branch,
      category: payload.category,
      description: payload.description.trim().slice(0, 250),
      mode: payload.mode,
      amount: payload.amount,
      addedByUid: profile.uid,
      addedByName: profile.displayName.slice(0, 120),
      addedByRole: profile.role,
      reviewStatus,
      reviewedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    docId = docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await appendActivityLog({
    action: 'CREATE',
    entityType: 'expense',
    entityId: docId,
    branch: payload.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Logged ${payload.category} expense of ${formatINR(payload.amount)} (${payload.mode}) for ${payload.branch}`,
    changes: [
      `Date: ${payload.date}`,
      `Amount: ${formatINR(payload.amount)}`,
      ...(payload.description.trim() ? [`Note: ${payload.description.trim()}`] : []),
    ],
  });

  return docId;
}

export async function markExpenseReviewed(
  profile: UserProfile,
  expense: DailyExpense
): Promise<void> {
  const path = `expenses/${expense.id}`;
  try {
    await updateDoc(doc(db, 'expenses', expense.id), {
      reviewStatus: 'reviewed',
      reviewedBy: profile.displayName.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendActivityLog({
    action: 'REVIEWED',
    entityType: 'expense',
    entityId: expense.id,
    branch: expense.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Verified ${expense.category} expense (${formatINR(expense.amount)}) submitted by ${expense.addedByName}`,
    changes: ['Review Status: pending_review -> reviewed'],
  });
}

export async function deleteDailyExpense(
  profile: UserProfile,
  expense: DailyExpense
): Promise<void> {
  const path = `expenses/${expense.id}`;
  try {
    await deleteDoc(doc(db, 'expenses', expense.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendActivityLog({
    action: 'DELETE',
    entityType: 'expense',
    entityId: expense.id,
    branch: expense.branch,
    actorUid: profile.uid,
    actorName: profile.displayName,
    actorRole: profile.role,
    summary: `Deleted ${expense.category} expense (${formatINR(expense.amount)}, ${expense.date})`,
    changes: [`Removed expense originally added by ${expense.addedByName}`],
  });
}

export function subscribeToCustomers(
  profile: UserProfile,
  onChange: (items: CustomerBooking[]) => void
): Unsubscribe {
  const path = 'customers';
  const q =
    profile.role === 'staff' && profile.branch !== 'all'
      ? query(collection(db, path), where('branch', '==', profile.branch), limit(300))
      : query(collection(db, path), where('branch', 'in', ['Dhankawadi', 'Nahre']), limit(800));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => docToCustomer(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.check_in || '').localeCompare(a.check_in || ''));
      onChange(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToExpenses(
  profile: UserProfile,
  onChange: (items: DailyExpense[]) => void
): Unsubscribe {
  const path = 'expenses';
  const q =
    profile.role === 'staff' && profile.branch !== 'all'
      ? query(collection(db, path), where('branch', '==', profile.branch), limit(300))
      : query(collection(db, path), where('branch', 'in', ['Dhankawadi', 'Nahre']), limit(800));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => docToExpense(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
      onChange(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToActivityLogs(
  profile: UserProfile,
  onChange: (items: ActivityLog[]) => void
): Unsubscribe {
  const path = 'activityLogs';
  const q =
    profile.role === 'staff' && profile.branch !== 'all'
      ? query(collection(db, path), where('branch', '==', profile.branch), limit(120))
      : query(collection(db, path), where('branch', 'in', ['Dhankawadi', 'Nahre', 'all']), limit(300));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => docToActivityLog(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onChange(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToAllUsers(
  onChange: (items: UserProfile[]) => void
): Unsubscribe {
  const path = 'users';
  const q = query(
    collection(db, path),
    where('status', 'in', ['pending', 'approved', 'rejected']),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => docToUserProfile(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          const rank = { pending: 0, approved: 1, rejected: 2 };
          return rank[a.status] - rank[b.status] || (b.createdAt || '').localeCompare(a.createdAt || '');
        });
      onChange(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToEmailNotifications(
  onChange: (items: EmailNotification[]) => void
): Unsubscribe {
  const path = 'emailNotifications';
  const q = query(
    collection(db, path),
    where('eventType', 'in', ['SIGNUP_REQUEST', 'APPROVED', 'REJECTED', 'ROLE_UPDATED']),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => docToEmailNotification(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onChange(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}
