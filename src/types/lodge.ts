export type Branch = 'Dhankawadi' | 'Nahre';
export type BranchScope = Branch | 'all';
export type UserRole = 'admin' | 'manager' | 'staff';
export type RequestedRole = 'staff' | 'manager';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type StayType = 'full_day' | '3hr';
export type ExpenseMode = 'Cash' | 'UPI' | 'Other';
export type ReviewStatus = 'pending_review' | 'reviewed';
export type Language = 'en' | 'mr';

export type ExpenseCategory =
  | 'Cleaning'
  | 'Laundry'
  | 'Water'
  | 'Electricity'
  | 'Maintenance'
  | 'Staff Tea/Snacks'
  | 'Other';

export type ReportPeriod =
  | 'daily'
  | '2days'
  | 'weekly'
  | 'monthly'
  | '6months'
  | '1year'
  | '2years'
  | 'all';

export type NavTab =
  | 'dashboard'
  | 'entry'
  | 'customers'
  | 'rooms'
  | 'expenses'
  | 'reports'
  | 'review';

export type ActivityAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'CHECKOUT'
  | 'SIGNUP_REQUEST'
  | 'USER_APPROVED'
  | 'USER_REJECTED'
  | 'ROLE_UPDATED'
  | 'REVIEWED';

export type EmailEventType =
  | 'SIGNUP_REQUEST'
  | 'APPROVED'
  | 'REJECTED'
  | 'ROLE_UPDATED';

export type EmailDeliveryStatus =
  | 'sent'
  | 'logged_smtp_not_configured'
  | 'failed';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  requestedRole: RequestedRole;
  role: UserRole;
  branch: BranchScope;
  status: ApprovalStatus;
  rejectionReason: string;
  approvedBy: string;
  approvedAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerBooking {
  id: string;
  receipt_no: string;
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
  total: number;
  checked_out: boolean;
  addedByUid: string;
  addedByName: string;
  addedByRole: UserRole;
  updatedByUid: string;
  updatedByName: string;
  updatedByRole: UserRole;
  reviewStatus: ReviewStatus;
  reviewedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DailyExpense {
  id: string;
  date: string;
  branch: Branch;
  category: ExpenseCategory;
  description: string;
  mode: ExpenseMode;
  amount: number;
  addedByUid: string;
  addedByName: string;
  addedByRole: UserRole;
  reviewStatus: ReviewStatus;
  reviewedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActivityLog {
  id: string;
  action: ActivityAction;
  entityType: 'customer' | 'expense' | 'user';
  entityId: string;
  branch: BranchScope;
  actorUid: string;
  actorName: string;
  actorRole: UserRole | 'pending';
  summary: string;
  changes: string[];
  createdAt?: string;
}

export interface EmailNotification {
  id: string;
  toEmail: string;
  recipientName: string;
  eventType: EmailEventType;
  subject: string;
  status: EmailDeliveryStatus;
  detail: string;
  triggeredByUid: string;
  triggeredByName: string;
  createdAt?: string;
}

export interface FinancialSummary {
  oyo: number;
  upi: number;
  cash: number;
  other: number;
  totalEarnings: number;
  totalExpenses: number;
  netProfit: number;
  bookingCount: number;
  expenseCount: number;
}

export interface ChartBucket {
  label: string;
  key: string;
  earnings: number;
  expenses: number;
  net: number;
}
