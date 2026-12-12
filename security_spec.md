# Blossom Inn Lodge — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **One-Time Admin Approval Gate**: No user with `status != 'approved'` may read or write `customers`, `expenses`, or operational `activityLogs`. Only the bootstrapped Admin (`sujalmamidwar19@gmail.com` with `email_verified == true`) or an approved `role == 'admin'` user can approve, reject, or change roles in `users/{uid}`.
2. **No Self-Privilege Escalation**: Non-admin signups on `users/{uid}` MUST set `status == 'pending'`, `requestedRole in ['staff', 'manager']`, `role == requestedRole`, and empty approval fields (`approvedBy == ''`, `approvedAt == ''`, `rejectionReason == ''`).
3. **PII Isolation**: User profiles (`users/{uid}`) contain email addresses and are readable only by the profile owner (`request.auth.uid == uid`) or Admin (`isAdmin()`).
4. **Branch Isolation for Staff**: Approved Staff (`role == 'staff'`) can only list, read, and create `customers`, `expenses`, and `activityLogs` whose `branch` matches their assigned `users/{uid}.branch`. Staff cannot delete records or edit submitted records—they may only check out an active booking in their assigned branch.
5. **Immutable Audit & Email Logs**: `activityLogs` and `emailNotifications` are strictly append-only (`allow update, delete: if false;`) and enforce `actorUid == request.auth.uid` / `triggeredByUid == request.auth.uid` and `createdAt == request.time`.
6. **Temporal & Schema Integrity**: Every write validates strict keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update), string `.size()` bounds, regex patterns, immutable creator fields, and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Approve Signup (`users/{uid}` create)**: Non-admin creates profile with `status: "approved", role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof (`users/{uid}` create/read)**: Caller presents `email: "sujalmamidwar19@gmail.com"` with `email_verified: false`. Expected: `PERMISSION_DENIED`.
3. **Self-Role Escalation (`users/{uid}` update)**: Pending or approved staff updates their own `role: "admin"` or `status: "approved"`. Expected: `PERMISSION_DENIED`.
4. **PII Cross-User Read (`users/{otherUid}` get)**: Approved staff or manager reads another user's profile document. Expected: `PERMISSION_DENIED`.
5. **Pending User Operational Read (`customers` list)**: User with `status: "pending"` attempts to list `customers`. Expected: `PERMISSION_DENIED`.
6. **Cross-Branch Staff Read/Create (`customers` create)**: Dhankawadi staff tries to create a booking with `branch: "Nahre"`. Expected: `PERMISSION_DENIED`.
7. **Shadow Field Injection (`customers` create)**: Approved user adds ghost field `isVipBypass: true` alongside valid fields. Expected: `PERMISSION_DENIED`.
8. **Backdated Client Timestamp (`expenses` create)**: Approved user supplies a custom `createdAt` not equal to `request.time`. Expected: `PERMISSION_DENIED`.
9. **Terminal State Violation (`customers` update)**: Staff tries to modify payment or re-open an already `checked_out: true` booking. Expected: `PERMISSION_DENIED`.
10. **Staff Delete Attempt (`customers/{id}` / `expenses/{id}` delete)**: Approved staff or manager attempts to delete a record. Expected: `PERMISSION_DENIED`.
11. **Audit Log Tampering (`activityLogs/{id}` update/delete)**: Even an Admin attempts to edit or delete an immutable audit log entry. Expected: `PERMISSION_DENIED`.
12. **Resource / ID Poisoning (`customers/{hugeId}` create)**: Attacker uses an invalid 200-char ID or 500-char guest name / 25-item changes array. Expected: `PERMISSION_DENIED`.
