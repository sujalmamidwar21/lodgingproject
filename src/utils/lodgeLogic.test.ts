import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPeriodChartSeries,
  canAccessTab,
  computeBookingDiff,
  computeFinancialSummary,
  filterCustomersForFinancials,
  filterExpensesForFinancials,
  filterVisibleCustomers,
  getAllowedPeriods,
  getOverdueCheckouts,
  getPgUsedBeds,
  getTotalNahrePgUsed,
  isWithinStaff2DayWindow,
  ROOMS_LIST,
  validateBookingInput,
} from './lodgeLogic.ts';
import type { CustomerBooking, DailyExpense } from '../types/lodge.ts';

const REF_DATE = new Date(2026, 11, 12, 14, 0, 0); // 2026-12-12

function makeBooking(overrides: Partial<CustomerBooking>): CustomerBooking {
  const oyo = overrides.oyo ?? 0;
  const upi = overrides.upi ?? 1000;
  const cash = overrides.cash ?? 500;
  const other = overrides.other ?? 0;
  return {
    id: overrides.id ?? 'c1',
    receipt_no: overrides.receipt_no ?? 'BIL-DK-001',
    branch: overrides.branch ?? 'Dhankawadi',
    name: overrides.name ?? 'Rohan Patil',
    mobile: overrides.mobile ?? '9823456710',
    aadhaar_last4: overrides.aadhaar_last4 ?? '1234',
    address: overrides.address ?? 'Pune',
    room: overrides.room ?? '101',
    stay_type: overrides.stay_type ?? 'full_day',
    check_in: overrides.check_in ?? '2026-12-12T12:00',
    check_out: overrides.check_out ?? '2026-12-13T11:00',
    guests: overrides.guests ?? 2,
    oyo,
    upi,
    cash,
    other,
    other_note: overrides.other_note ?? '',
    total: oyo + upi + cash + other,
    checked_out: overrides.checked_out ?? false,
    addedByUid: 'u1',
    addedByName: 'Prem',
    addedByRole: 'staff',
    updatedByUid: 'u1',
    updatedByName: 'Prem',
    updatedByRole: 'staff',
    reviewStatus: 'pending_review',
    reviewedBy: '',
  };
}

function makeExpense(overrides: Partial<DailyExpense>): DailyExpense {
  return {
    id: overrides.id ?? 'e1',
    date: overrides.date ?? '2026-12-12',
    branch: overrides.branch ?? 'Dhankawadi',
    category: overrides.category ?? 'Laundry',
    description: overrides.description ?? 'Bedsheets',
    mode: overrides.mode ?? 'Cash',
    amount: overrides.amount ?? 400,
    addedByUid: 'u1',
    addedByName: 'Prem',
    addedByRole: 'staff',
    reviewStatus: 'pending_review',
    reviewedBy: '',
  };
}

test('Staff 2-day window includes today and yesterday ONLY and excludes 3+ days ago', () => {
  assert.equal(isWithinStaff2DayWindow('2026-12-12T09:00', REF_DATE), true);
  assert.equal(isWithinStaff2DayWindow('2026-12-11T23:59', REF_DATE), true);
  assert.equal(isWithinStaff2DayWindow('2026-12-10T23:59', REF_DATE), false);
  assert.equal(isWithinStaff2DayWindow('2026-12-13T01:00', REF_DATE), false);
});

test('Staff financials strictly cap at 2 days and assigned branch even if wider period is requested', () => {
  const bookings = [
    makeBooking({ id: 'today-dk', branch: 'Dhankawadi', check_in: '2026-12-12T10:00', upi: 1000, cash: 0 }),
    makeBooking({ id: 'yest-dk', branch: 'Dhankawadi', check_in: '2026-12-11T10:00', upi: 800, cash: 0 }),
    makeBooking({ id: '3days-dk', branch: 'Dhankawadi', check_in: '2026-12-09T10:00', upi: 2000, cash: 0 }),
    makeBooking({ id: 'today-nh', branch: 'Nahre', check_in: '2026-12-12T10:00', upi: 3000, cash: 0 }),
  ];

  const staffScoped = filterCustomersForFinancials(
    bookings,
    'staff',
    'Dhankawadi',
    'all',
    '2years', // Staff attempting to request 2years must still be locked to 2days!
    REF_DATE
  );
  assert.deepEqual(
    staffScoped.map((c) => c.id),
    ['today-dk', 'yest-dk']
  );

  const expenses = [
    makeExpense({ id: 'e-today', branch: 'Dhankawadi', date: '2026-12-12', amount: 300 }),
    makeExpense({ id: 'e-yest', branch: 'Dhankawadi', date: '2026-12-11', amount: 200 }),
    makeExpense({ id: 'e-old', branch: 'Dhankawadi', date: '2026-12-10', amount: 900 }),
    makeExpense({ id: 'e-nh', branch: 'Nahre', date: '2026-12-12', amount: 500 }),
  ];
  const staffExp = filterExpensesForFinancials(
    expenses,
    'staff',
    'Dhankawadi',
    'all',
    '1year',
    REF_DATE
  );
  assert.deepEqual(
    staffExp.map((e) => e.id),
    ['e-today', 'e-yest']
  );

  const summary = computeFinancialSummary(staffScoped, staffExp);
  assert.equal(summary.totalEarnings, 1800);
  assert.equal(summary.totalExpenses, 500);
  assert.equal(summary.netProfit, 1300);
});

test('Admin and Manager can query Weekly, Monthly, 6 Months, 1 Year, and 2 Years across branches', () => {
  const bookings = [
    makeBooking({ id: 'd0', branch: 'Dhankawadi', check_in: '2026-12-12T10:00', upi: 1000, cash: 0 }),
    makeBooking({ id: 'w1', branch: 'Nahre', check_in: '2026-12-07T10:00', upi: 1000, cash: 0 }),
    makeBooking({ id: 'm1', branch: 'Dhankawadi', check_in: '2026-11-20T10:00', upi: 1000, cash: 0 }),
    makeBooking({ id: 'm5', branch: 'Nahre', check_in: '2026-07-15T10:00', upi: 1000, cash: 0 }),
    makeBooking({ id: 'y1', branch: 'Dhankawadi', check_in: '2026-02-01T10:00', upi: 1000, cash: 0 }),
    makeBooking({ id: 'y2', branch: 'Nahre', check_in: '2025-03-10T10:00', upi: 1000, cash: 0 }),
    makeBooking({ id: 'y3', branch: 'Dhankawadi', check_in: '2024-01-01T10:00', upi: 1000, cash: 0 }),
  ];

  const ids = (period: Parameters<typeof filterCustomersForFinancials>[4]) =>
    filterCustomersForFinancials(bookings, 'manager', 'all', 'all', period, REF_DATE).map((c) => c.id);

  assert.deepEqual(ids('daily'), ['d0']);
  assert.deepEqual(ids('weekly'), ['d0', 'w1']);
  assert.deepEqual(ids('monthly'), ['d0', 'w1', 'm1']);
  assert.deepEqual(ids('6months'), ['d0', 'w1', 'm1', 'm5']);
  assert.deepEqual(ids('1year'), ['d0', 'w1', 'm1', 'm5', 'y1']);
  assert.deepEqual(ids('2years'), ['d0', 'w1', 'm1', 'm5', 'y1', 'y2']);
  assert.deepEqual(ids('all'), ['d0', 'w1', 'm1', 'm5', 'y1', 'y2', 'y3']);

  // Branch filter works for Admin/Manager
  const nahre2Y = filterCustomersForFinancials(bookings, 'admin', 'all', 'Nahre', '2years', REF_DATE);
  assert.deepEqual(nahre2Y.map((c) => c.id), ['w1', 'm5', 'y2']);
});

test('Role permissions restrict tabs and allowed periods properly', () => {
  assert.deepEqual(getAllowedPeriods('staff'), ['2days']);
  assert.ok(getAllowedPeriods('manager').includes('6months'));
  assert.ok(getAllowedPeriods('manager').includes('2years'));
  assert.equal(canAccessTab('staff', 'reports'), false);
  assert.equal(canAccessTab('staff', 'review'), false);
  assert.equal(canAccessTab('manager', 'reports'), true);
  assert.equal(canAccessTab('manager', 'review'), true);
  assert.equal(canAccessTab('admin', 'review'), true);
});

test('Booking validation prevents duplicate rooms and enforces Nahre PG bed & total 17-guest limits', () => {
  const existing = [
    makeBooking({ id: 'b1', branch: 'Dhankawadi', room: '101', checked_out: false }),
    makeBooking({ id: 'pg1', branch: 'Nahre', room: 'PG-1', guests: 2, checked_out: false }),
    makeBooking({ id: 'pg2', branch: 'Nahre', room: 'PG-2', guests: 3, checked_out: false }),
    makeBooking({ id: 'pg3', branch: 'Nahre', room: 'PG-3', guests: 3, checked_out: false }),
    makeBooking({ id: 'pg4', branch: 'Nahre', room: 'PG-4', guests: 4, checked_out: false }),
    makeBooking({ id: 'pg5', branch: 'Nahre', room: 'PG-5', guests: 4, checked_out: false }),
  ];

  assert.equal(ROOMS_LIST.Dhankawadi.length, 16);
  assert.equal(ROOMS_LIST.Nahre.length, 22);
  assert.equal(ROOMS_LIST.Nahre.filter((r) => !r.startsWith('PG')).length, 17);
  assert.equal(ROOMS_LIST.Nahre.filter((r) => r.startsWith('PG')).length, 5);
  assert.equal(getPgUsedBeds(existing, 'Nahre', 'PG-1'), 2);
  assert.equal(getTotalNahrePgUsed(existing), 16);

  // Duplicate regular room blocked
  const dupErr = validateBookingInput(
    {
      name: 'Test Guest',
      mobile: '9876543210',
      aadhaarDigits: '123456789012',
      address: 'Pune',
      branch: 'Dhankawadi',
      room: '101',
      checkIn: '2026-12-12T12:00',
      checkOut: '2026-12-13T11:00',
      guests: 1,
      oyo: 0,
      upi: 1000,
      cash: 0,
      other: 0,
      otherNote: '',
      isEdit: false,
    },
    existing
  );
  assert.match(dupErr ?? '', /already occupied/i);

  // Exceeding PG-1 room capacity (2 used + 2 requested > 3)
  const pgRoomErr = validateBookingInput(
    {
      name: 'PG Guest',
      mobile: '9876543210',
      aadhaarDigits: '123456789012',
      address: 'Nahre',
      branch: 'Nahre',
      room: 'PG-1',
      checkIn: '2026-12-12T12:00',
      checkOut: '2026-12-13T11:00',
      guests: 2,
      oyo: 0,
      upi: 1000,
      cash: 0,
      other: 0,
      otherNote: '',
      isEdit: false,
    },
    existing
  );
  assert.match(pgRoomErr ?? '', /only has 1 bed/i);

  // 1 more guest fits PG-1 (total becomes 17)
  const okPg = validateBookingInput(
    {
      name: 'PG Guest',
      mobile: '9876543210',
      aadhaarDigits: '123456789012',
      address: 'Nahre',
      branch: 'Nahre',
      room: 'PG-1',
      checkIn: '2026-12-12T12:00',
      checkOut: '2026-12-13T11:00',
      guests: 1,
      oyo: 0,
      upi: 1000,
      cash: 0,
      other: 0,
      otherNote: '',
      isEdit: false,
    },
    existing
  );
  assert.equal(okPg, null);
});

test('Change diff tracker, overdue checkout detection, visible staff stays, and chart bucketing work accurately', () => {
  const prev = makeBooking({ room: '101', cash: 500, total: 1500, check_out: '2026-12-12T11:00' });
  const diffs = computeBookingDiff(prev, { room: '104', cash: 800, total: 1800 });
  assert.deepEqual(diffs, ['Room: 101 -> 104', 'Cash: ₹500 -> ₹800', 'Total: ₹1,500 -> ₹1,800']);

  const overdue = getOverdueCheckouts([prev], REF_DATE.getTime());
  assert.equal(overdue.length, 1);

  const oldActive = makeBooking({ id: 'old-active', check_in: '2026-12-01T12:00', checked_out: false });
  const oldDone = makeBooking({ id: 'old-done', check_in: '2026-12-01T12:00', checked_out: true });
  const vis = filterVisibleCustomers([oldActive, oldDone], 'staff', 'Dhankawadi', 'all', REF_DATE);
  assert.deepEqual(vis.map((v) => v.id), ['old-active']);

  const buckets = buildPeriodChartSeries([prev], [makeExpense({ date: '2026-12-12', amount: 300 })], '2days', REF_DATE);
  assert.equal(buckets.length, 2);
  assert.equal(buckets[1].label, 'Today');
  assert.equal(buckets[1].earnings, 1500);
  assert.equal(buckets[1].expenses, 300);
  assert.equal(buckets[1].net, 1200);
});
