import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Static verification suite for firestore.rules ensuring all 12 "Dirty Dozen"
 * security gates and all collections in firebase-blueprint.json are enforced.
 */
const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'));

test('Rules begin with rules_version 2 and default-deny catch-all', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('Every collection in firebase-blueprint.json has an explicit match block', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 5);
  for (const collectionPath of paths) {
    const cleanPath = collectionPath.replace(/^\//, '');
    assert.ok(
      rulesText.includes(`match /${cleanPath}`),
      `Missing match block for ${collectionPath}`
    );
  }
});

test('Dirty Dozen #1-3: Admin verification requires email_verified and non-admins cannot self-approve', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /request\.auth\.token\.email == 'sujalmamidwar19@gmail\.com'/);
  assert.match(rulesText, /incoming\(\)\.status == 'pending'/);
  assert.match(rulesText, /incoming\(\)\.role == incoming\(\)\.requestedRole/);
});

test('Dirty Dozen #4-6: PII isolation on users and branch scoping on staff list/get/create', () => {
  assert.match(rulesText, /allow get: if isVerified\(\) && isValidId\(uid\) && \(request\.auth\.uid == uid \|\| isAdmin\(\)\);/);
  assert.match(rulesText, /isApprovedStaff\(\) && existing\(\)\.branch == userBranch\(\)/);
  assert.match(rulesText, /isApprovedStaff\(\) &&[\s\S]*incoming\(\)\.branch == userBranch\(\)/);
});

test('Dirty Dozen #7-12: Strict schema keys, server timestamps, terminal state lock, and immutable logs', () => {
  assert.match(rulesText, /hasAll\(/);
  assert.match(rulesText, /hasOnly\(/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /existing\(\)\.checked_out == false/);
  assert.match(rulesText, /match \/activityLogs\/\{logId\}[\s\S]*allow update, delete: if false;/);
  assert.match(rulesText, /match \/emailNotifications\/\{notifId\}[\s\S]*allow update, delete: if false;/);
  assert.match(rulesText, /data\.changes\.size\(\) <= 15/);
});
