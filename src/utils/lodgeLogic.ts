import type {
  Branch,
  BranchScope,
  ChartBucket,
  CustomerBooking,
  DailyExpense,
  ExpenseCategory,
  ExpenseMode,
  FinancialSummary,
  Language,
  NavTab,
  ReportPeriod,
  StayType,
  UserRole,
} from '../types/lodge';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sujalmamidwar19@gmail.com';

export const BRANCH_INFO: Record<Branch, { address: string; phone: string }> = {
  Dhankawadi: {
    address: 'Near Bharati Vidyapeeth Gate, Dhankawadi, Pune 411043',
    phone: '+91 98220 11223',
  },
  Nahre: {
    address: 'Near Sinhgad College Road, Nahre, Pune 411041',
    phone: '+91 98220 44556',
  },
};

export const ROOMS_LIST: Record<Branch, string[]> = {
  Dhankawadi: [
    '101', '102', '103', '104',
    '201', '202', '203', '204',
    '301', '302', '303', '304',
    '401', '402', '403', '404',
  ],
  Nahre: [
    '201', '202', '203', '204', '205', '206', '207', '208', '209',
    '210', '211', '212', '213', '214', '215', '216', '217',
    'PG-1', 'PG-2', 'PG-3', 'PG-4', 'PG-5',
  ],
};

export const NAHRE_PG_BEDS: Record<string, number> = {
  'PG-1': 3,
  'PG-2': 3,
  'PG-3': 3,
  'PG-4': 4,
  'PG-5': 4,
};

export const NAHRE_PG_TOTAL_CAPACITY = 17;

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Cleaning',
  'Laundry',
  'Water',
  'Electricity',
  'Maintenance',
  'Staff Tea/Snacks',
  'Other',
];

export const EXPENSE_MODES: ExpenseMode[] = ['Cash', 'UPI', 'Other'];

export const PERIOD_LABELS: Record<ReportPeriod, string> = {
  daily: 'Today',
  '2days': 'Last 2 Days',
  weekly: 'Weekly (7D)',
  monthly: 'Monthly (30D)',
  '6months': '6 Months',
  '1year': '1 Year',
  '2years': '2 Years',
  all: 'All Time',
};

export const ADMIN_MANAGER_PERIODS: ReportPeriod[] = [
  'daily',
  'weekly',
  'monthly',
  '6months',
  '1year',
  '2years',
  'all',
];

export const STAFF_PERIODS: ReportPeriod[] = ['2days'];

export function getAllowedPeriods(role: UserRole): ReportPeriod[] {
  return role === 'staff' ? STAFF_PERIODS : ADMIN_MANAGER_PERIODS;
}

export function canAccessTab(role: UserRole, tab: NavTab): boolean {
  if (role === 'staff') {
    return tab !== 'reports' && tab !== 'review';
  }
  return true;
}

export function toLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toLocalDateTimeStr(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${toLocalDateStr(date)}T${hh}:${mm}`;
}

export function getDefaultStayDates(stayType: StayType, now: Date = new Date()): {
  checkIn: string;
  checkOut: string;
} {
  if (stayType === '3hr') {
    const out = new Date(now.getTime() + 3 * 3600000);
    return {
      checkIn: toLocalDateTimeStr(now),
      checkOut: toLocalDateTimeStr(out),
    };
  }
  const today = toLocalDateStr(now);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return {
    checkIn: `${today}T12:00`,
    checkOut: `${toLocalDateStr(next)}T11:00`,
  };
}

/**
 * Returns YYYY-MM-DD inclusive start cutoff for a report period relative to referenceDate.
 * - daily: today only
 * - 2days: yesterday + today (strictly 2 calendar days for Staff)
 * - weekly: last 7 days inclusive (today - 6 days)
 * - monthly: last 30 days inclusive (today - 29 days)
 * - 6months: 6 calendar months back
 * - 1year: 12 calendar months back
 * - 2years: 24 calendar months back
 * - all: null (no lower bound)
 */
export function getPeriodStartDate(
  period: ReportPeriod,
  referenceDate: Date = new Date()
): string | null {
  const base = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  switch (period) {
    case 'daily':
      return toLocalDateStr(base);
    case '2days': {
      const d = new Date(base);
      d.setDate(d.getDate() - 1);
      return toLocalDateStr(d);
    }
    case 'weekly': {
      const d = new Date(base);
      d.setDate(d.getDate() - 6);
      return toLocalDateStr(d);
    }
    case 'monthly': {
      const d = new Date(base);
      d.setDate(d.getDate() - 29);
      return toLocalDateStr(d);
    }
    case '6months': {
      const d = new Date(base);
      d.setMonth(d.getMonth() - 6);
      return toLocalDateStr(d);
    }
    case '1year': {
      const d = new Date(base);
      d.setFullYear(d.getFullYear() - 1);
      return toLocalDateStr(d);
    }
    case '2years': {
      const d = new Date(base);
      d.setFullYear(d.getFullYear() - 2);
      return toLocalDateStr(d);
    }
    case 'all':
      return null;
  }
}

export function extractDatePart(dateOrDateTime: string): string {
  return String(dateOrDateTime || '').slice(0, 10);
}

/**
 * Staff strictly see only the last 2 calendar days (today + yesterday) of earnings and expenses.
 */
export function isWithinStaff2DayWindow(
  dateOrDateTime: string,
  referenceDate: Date = new Date()
): boolean {
  const datePart = extractDatePart(dateOrDateTime);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return false;
  const start = getPeriodStartDate('2days', referenceDate)!;
  const end = toLocalDateStr(referenceDate);
  return datePart >= start && datePart <= end;
}

export function filterCustomersForFinancials(
  customers: CustomerBooking[],
  role: UserRole,
  userBranch: BranchScope,
  selectedBranch: BranchScope,
  requestedPeriod: ReportPeriod,
  referenceDate: Date = new Date()
): CustomerBooking[] {
  const effectivePeriod: ReportPeriod = role === 'staff' ? '2days' : requestedPeriod;
  const startCutoff = getPeriodStartDate(effectivePeriod, referenceDate);
  const todayStr = toLocalDateStr(referenceDate);

  return customers.filter((c) => {
    if (role === 'staff') {
      if (userBranch !== 'all' && c.branch !== userBranch) return false;
      const d = extractDatePart(c.check_in);
      return Boolean(startCutoff && d >= startCutoff && d <= todayStr);
    }
    if (selectedBranch !== 'all' && c.branch !== selectedBranch) return false;
    if (!startCutoff) return true;
    const d = extractDatePart(c.check_in);
    return d >= startCutoff;
  });
}

/**
 * Visible customer bookings in the Customers / Rooms operational views.
 * Staff see active stays in their branch (to manage checkouts) + bookings from the last 2 days.
 */
export function filterVisibleCustomers(
  customers: CustomerBooking[],
  role: UserRole,
  userBranch: BranchScope,
  selectedBranch: BranchScope,
  referenceDate: Date = new Date()
): CustomerBooking[] {
  return customers.filter((c) => {
    if (role === 'staff') {
      if (userBranch !== 'all' && c.branch !== userBranch) return false;
      return !c.checked_out || isWithinStaff2DayWindow(c.check_in, referenceDate);
    }
    if (selectedBranch !== 'all' && c.branch !== selectedBranch) return false;
    return true;
  });
}

export function filterExpensesForFinancials(
  expenses: DailyExpense[],
  role: UserRole,
  userBranch: BranchScope,
  selectedBranch: BranchScope,
  requestedPeriod: ReportPeriod,
  referenceDate: Date = new Date()
): DailyExpense[] {
  const effectivePeriod: ReportPeriod = role === 'staff' ? '2days' : requestedPeriod;
  const startCutoff = getPeriodStartDate(effectivePeriod, referenceDate);
  const todayStr = toLocalDateStr(referenceDate);

  return expenses.filter((e) => {
    if (role === 'staff') {
      if (userBranch !== 'all' && e.branch !== userBranch) return false;
      const d = extractDatePart(e.date);
      return Boolean(startCutoff && d >= startCutoff && d <= todayStr);
    }
    if (selectedBranch !== 'all' && e.branch !== selectedBranch) return false;
    if (!startCutoff) return true;
    const d = extractDatePart(e.date);
    return d >= startCutoff;
  });
}

export function computeFinancialSummary(
  customers: CustomerBooking[],
  expenses: DailyExpense[]
): FinancialSummary {
  let oyo = 0;
  let upi = 0;
  let cash = 0;
  let other = 0;
  for (const c of customers) {
    oyo += Number(c.oyo || 0);
    upi += Number(c.upi || 0);
    cash += Number(c.cash || 0);
    other += Number(c.other || 0);
  }
  const totalEarnings = oyo + upi + cash + other;
  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  return {
    oyo,
    upi,
    cash,
    other,
    totalEarnings,
    totalExpenses,
    netProfit: totalEarnings - totalExpenses,
    bookingCount: customers.length,
    expenseCount: expenses.length,
  };
}

export function buildPeriodChartSeries(
  customers: CustomerBooking[],
  expenses: DailyExpense[],
  period: ReportPeriod,
  referenceDate: Date = new Date()
): ChartBucket[] {
  const useMonthlyBuckets =
    period === '6months' || period === '1year' || period === '2years' || period === 'all';

  const buckets = new Map<string, ChartBucket>();

  const ensureBucket = (key: string, label: string) => {
    if (!buckets.has(key)) {
      buckets.set(key, { key, label, earnings: 0, expenses: 0, net: 0 });
    }
    return buckets.get(key)!;
  };

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  if (period === '2days') {
    for (let i = 1; i >= 0; i--) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate() - i);
      const key = toLocalDateStr(d);
      ensureBucket(key, i === 0 ? 'Today' : 'Yesterday');
    }
  } else if (period === 'weekly') {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate() - i);
      const key = toLocalDateStr(d);
      ensureBucket(key, `${d.getDate()} ${monthNames[d.getMonth()]}`);
    }
  } else if (period === '6months' || period === '1year' || period === '2years') {
    const monthsCount = period === '6months' ? 6 : period === '1year' ? 12 : 24;
    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${monthNames[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`;
      ensureBucket(key, label);
    }
  }

  for (const c of customers) {
    const datePart = extractDatePart(c.check_in);
    if (!datePart) continue;
    const key = useMonthlyBuckets ? datePart.slice(0, 7) : datePart;
    const label = useMonthlyBuckets
      ? `${monthNames[Math.max(0, Number(key.slice(5, 7)) - 1)] || key.slice(5, 7)} '${key.slice(2, 4)}`
      : `${Number(datePart.slice(8, 10))} ${monthNames[Math.max(0, Number(datePart.slice(5, 7)) - 1)] || ''}`;
    const b = ensureBucket(key, label);
    b.earnings += Number(c.oyo || 0) + Number(c.upi || 0) + Number(c.cash || 0) + Number(c.other || 0);
  }

  for (const e of expenses) {
    const datePart = extractDatePart(e.date);
    if (!datePart) continue;
    const key = useMonthlyBuckets ? datePart.slice(0, 7) : datePart;
    const label = useMonthlyBuckets
      ? `${monthNames[Math.max(0, Number(key.slice(5, 7)) - 1)] || key.slice(5, 7)} '${key.slice(2, 4)}`
      : `${Number(datePart.slice(8, 10))} ${monthNames[Math.max(0, Number(datePart.slice(5, 7)) - 1)] || ''}`;
    const b = ensureBucket(key, label);
    b.expenses += Number(e.amount || 0);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((b) => ({ ...b, net: b.earnings - b.expenses }));
}

export function getPgUsedBeds(
  customers: CustomerBooking[],
  branch: Branch,
  room: string,
  excludeId?: string | null
): number {
  return customers
    .filter((c) => c.branch === branch && c.room === room && !c.checked_out && c.id !== excludeId)
    .reduce((sum, c) => sum + Number(c.guests || 1), 0);
}

export function getTotalNahrePgUsed(
  customers: CustomerBooking[],
  excludeId?: string | null
): number {
  return customers
    .filter((c) => c.branch === 'Nahre' && c.room.startsWith('PG') && !c.checked_out && c.id !== excludeId)
    .reduce((sum, c) => sum + Number(c.guests || 1), 0);
}

export function isRoomOccupied(
  customers: CustomerBooking[],
  branch: Branch,
  room: string,
  excludeId?: string | null
): boolean {
  if (branch === 'Nahre' && room.startsWith('PG')) {
    return getPgUsedBeds(customers, branch, room, excludeId) >= (NAHRE_PG_BEDS[room] || 3);
  }
  return customers.some(
    (c) => c.branch === branch && c.room === room && !c.checked_out && c.id !== excludeId
  );
}

export interface BookingValidationInput {
  name: string;
  mobile: string;
  aadhaarDigits: string;
  address: string;
  branch: Branch;
  room: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  oyo: number;
  upi: number;
  cash: number;
  other: number;
  otherNote: string;
  isEdit: boolean;
  excludeId?: string | null;
}

export function validateBookingInput(
  input: BookingValidationInput,
  existingCustomers: CustomerBooking[]
): string | null {
  if (!input.name.trim()) return 'Customer name is required.';
  if (!/^\d{10}$/.test(input.mobile.trim())) return 'Mobile number must be exactly 10 digits.';
  if (!input.isEdit && !/^\d{12}$/.test(input.aadhaarDigits)) {
    return 'Aadhaar number must be exactly 12 digits.';
  }
  if (input.isEdit && input.aadhaarDigits.length > 0 && !/^\d{12}$/.test(input.aadhaarDigits)) {
    return 'If updating Aadhaar, enter all 12 digits.';
  }
  if (!input.address.trim()) return 'Guest address is required.';
  if (!input.checkIn || !input.checkOut) return 'Check-in and check-out times are required.';
  if (new Date(input.checkOut).getTime() <= new Date(input.checkIn).getTime()) {
    return 'Check-out time must be after check-in time.';
  }
  if (!Number.isInteger(input.guests) || input.guests < 1 || input.guests > 20) {
    return 'Number of guests must be between 1 and 20.';
  }
  if (input.other > 0 && !input.otherNote.trim()) {
    return 'Please specify a note for Other payment (e.g. Card / NEFT).';
  }

  if (input.branch === 'Nahre' && input.room.startsWith('PG')) {
    const usedRoom = getPgUsedBeds(existingCustomers, input.branch, input.room, input.excludeId);
    const capRoom = NAHRE_PG_BEDS[input.room] || 3;
    const totalPg = getTotalNahrePgUsed(existingCustomers, input.excludeId);
    if (usedRoom + input.guests > capRoom) {
      return `${input.room} only has ${Math.max(0, capRoom - usedRoom)} bed(s) left (max ${capRoom}).`;
    }
    if (totalPg + input.guests > NAHRE_PG_TOTAL_CAPACITY) {
      return `Nahre total PG capacity is ${NAHRE_PG_TOTAL_CAPACITY} guests (${Math.max(0, NAHRE_PG_TOTAL_CAPACITY - totalPg)} remaining).`;
    }
  } else if (isRoomOccupied(existingCustomers, input.branch, input.room, input.excludeId)) {
    return `Room ${input.room} in ${input.branch} is already occupied. Duplicate check-in prevented.`;
  }

  return null;
}

export function getOverdueCheckouts(
  customers: CustomerBooking[],
  nowMs: number = Date.now()
): CustomerBooking[] {
  return customers.filter(
    (c) => !c.checked_out && Number.isFinite(new Date(c.check_out).getTime()) && new Date(c.check_out).getTime() <= nowMs
  );
}

export function formatINR(amount: number): string {
  return `₹${Math.round(Number(amount || 0)).toLocaleString('en-IN')}`;
}

export function formatMaskedAadhaar(last4: string): string {
  return `XXXX XXXX ${String(last4 || '0000').slice(-4)}`;
}

export function generateReceiptNo(branch: Branch, existingCount: number): string {
  const prefix = branch === 'Dhankawadi' ? 'DK' : 'NH';
  const seq = String(existingCount + 1).padStart(3, '0');
  const suffix = String(Date.now()).slice(-3);
  return `BIL-${prefix}-${seq}-${suffix}`;
}

export function computeBookingDiff(
  prev: CustomerBooking,
  next: Partial<CustomerBooking>
): string[] {
  const fields: Array<{ key: keyof CustomerBooking; label: string; currency?: boolean }> = [
    { key: 'name', label: 'Guest' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'branch', label: 'Branch' },
    { key: 'room', label: 'Room' },
    { key: 'stay_type', label: 'Stay Type' },
    { key: 'check_in', label: 'Check-In' },
    { key: 'check_out', label: 'Check-Out' },
    { key: 'guests', label: 'Guests' },
    { key: 'oyo', label: 'OYO', currency: true },
    { key: 'upi', label: 'UPI', currency: true },
    { key: 'cash', label: 'Cash', currency: true },
    { key: 'other', label: 'Other', currency: true },
    { key: 'total', label: 'Total', currency: true },
    { key: 'checked_out', label: 'Checked Out' },
  ];

  const diffs: string[] = [];
  for (const f of fields) {
    if (next[f.key] === undefined) continue;
    if (prev[f.key] !== next[f.key]) {
      const oldVal = f.currency ? formatINR(Number(prev[f.key] || 0)) : String(prev[f.key]);
      const newVal = f.currency ? formatINR(Number(next[f.key] || 0)) : String(next[f.key]);
      diffs.push(`${f.label}: ${oldVal} -> ${newVal}`);
    }
  }
  return diffs.slice(0, 12);
}

export const I18N: Record<Language, Record<string, string>> = {
  en: {
    appTitle: 'Blossom Inn Lodge',
    subtitle: 'Dhankawadi & Nahre Operations',
    logout: 'Sign Out',
    navDash: 'Dashboard',
    navEntry: 'New Check-In',
    navCust: 'Customers',
    navRooms: 'Rooms',
    navExpenses: 'Expenses',
    navReports: 'Reports & Analytics',
    navReview: 'Review & Approvals',
    branchView: 'Branch',
    paySplitTitle: 'Payment Mode Split',
    formTitle: 'New Customer Check-In',
    lblName: 'Customer Name *',
    lblMobile: 'Mobile Number (10 digits) *',
    lblAadhaar: 'Aadhaar Number (12 digits) *',
    lblAddress: 'Address *',
    lblBranch: 'Branch *',
    lblRoom: 'Room Number *',
    lblCheckIn: 'Check-In Date & Time *',
    lblCheckOut: 'Check-Out Date & Time *',
    lblGuests: 'Guests *',
    paySectionTitle: 'Split Payment Breakdown',
    lblTotal: 'Total Amount (₹)',
    btnSave: 'Save Check-In',
    roomStatusTitle: 'Room Availability Status',
    expTitle: 'Record Daily Expense',
    activityLogTitle: 'Audit Trail & Change Log',
  },
  mr: {
    appTitle: 'ब्लॉसम इन लॉज',
    subtitle: 'धनकवडी आणि नऱ्हे व्यवस्थापन',
    logout: 'बाहेर पडा',
    navDash: 'डॅशबोर्ड',
    navEntry: 'नवीन नोंदणी',
    navCust: 'ग्राहक यादी',
    navRooms: 'खोल्यांची स्थिती',
    navExpenses: 'दैनिक खर्च',
    navReports: 'अहवाल व विश्लेषण',
    navReview: 'मंजुरी व पडताळणी',
    branchView: 'शाखा',
    paySplitTitle: 'पेमेंट विभागणी',
    formTitle: 'नवीन ग्राहक चेक-इन',
    lblName: 'ग्राहकाचे नाव *',
    lblMobile: 'मोबाईल नंबर (१० अंकी) *',
    lblAadhaar: 'आधार नंबर (१२ अंकी) *',
    lblAddress: 'पत्ता *',
    lblBranch: 'शाखा *',
    lblRoom: 'रूम नंबर *',
    lblCheckIn: 'चेक-इन दिनांक व वेळ *',
    lblCheckOut: 'चेक-आउट दिनांक व वेळ *',
    lblGuests: 'पाहुण्यांची संख्या *',
    paySectionTitle: 'पेमेंट विभाग (एकापेक्षा जास्त पर्याय)',
    lblTotal: 'एकूण रक्कम (₹)',
    btnSave: 'ग्राहक जतन करा',
    roomStatusTitle: 'खोल्यांची उपलब्धता',
    expTitle: 'दैनिक खर्च नोंदवा',
    activityLogTitle: 'कामाची नोंद व बदल (Audit Log)',
  },
};
