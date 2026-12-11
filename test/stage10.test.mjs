import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPolicyBackup, diffPolicyCopies, restorePolicyCopy, verifyPolicyBackup,
} from '../src/policy-backup.mjs';
import { restoreOneNote, verifyNoteBackup } from '../src/note-recovery.mjs';
import { STAGE10_TEST_NOTE_BACKUP } from './fixtures/stage10-note-backup.mjs';

const policy = () => ({
  deciderRules: ['device_registered', 'step_up_required', 'resource_scope'],
  allowedRoutes: ['GET /api/notes/:id', 'PUT /api/notes/:id', 'DELETE /api/notes/:id'],
  database: { table: 'notes', rls: true, ownerPredicate: 'auth.uid() = owner_id' },
});

test('policy backup detects only the changed trial rule and refuses tampering', () => {
  const backup = createPolicyBackup(policy());
  assert.equal(verifyPolicyBackup(backup), true);
  const trial = structuredClone(backup.policy);
  trial.allowedRoutes[0] = 'GET /api/notes';
  const diffs = diffPolicyCopies(backup, trial);
  assert.deepEqual(diffs.map((item) => item.path), ['allowedRoutes[0]']);
  assert.equal(diffs[0].before, 'GET /api/notes/:id');
  assert.equal(diffs[0].after, 'GET /api/notes');
  const changedBackup = { ...backup, policy: { ...backup.policy, deciderRules: [] } };
  assert.equal(verifyPolicyBackup(changedBackup), false);
  assert.throws(() => diffPolicyCopies(changedBackup, trial), /HASH_MISMATCH/u);
});

test('policy restore returns the verified copy and preserves audit history without mutating inputs', () => {
  const backup = createPolicyBackup(policy());
  const trial = structuredClone(backup.policy);
  trial.database.ownerPredicate = 'true';
  const auditHistory = [{ id: 'fake-audit-1', event: 'policy-test', at: '2030-01-01T00:00:00Z' }];
  const result = restorePolicyCopy(backup, trial, auditHistory);
  assert.deepEqual(result.policy, backup.policy);
  assert.deepEqual(result.auditHistory, auditHistory);
  assert.deepEqual(result.changedPaths, ['database.ownerPredicate']);
  assert.equal(result.restoredFromHash, backup.sha256);
  assert.equal(trial.database.ownerPredicate, 'true');
});

test('single-note restore verifies ID, owner, content hash and preserves other notes and audit history', () => {
  assert.equal(verifyNoteBackup(STAGE10_TEST_NOTE_BACKUP), true);
  const other = { public_id: 'a4000000-0000-4000-8000-000000000001', owner_id: 'a4000000-0000-4000-8000-000000000002', title: 'A 가상 메모', content: '보존' };
  const corrupted = { public_id: STAGE10_TEST_NOTE_BACKUP.id, owner_id: STAGE10_TEST_NOTE_BACKUP.ownerId, title: '변조', content: '변조된 내용' };
  const auditHistory = [{ id: 'fake-audit-2', event: 'before-restore' }];
  const result = restoreOneNote({
    backup: STAGE10_TEST_NOTE_BACKUP,
    currentRows: [other, corrupted],
    auditHistory,
    authenticatedOwnerId: STAGE10_TEST_NOTE_BACKUP.ownerId,
  });
  assert.equal(result.rows.length, 2);
  assert.deepEqual(result.rows[0], other);
  assert.equal(result.rows[1].public_id, STAGE10_TEST_NOTE_BACKUP.id);
  assert.equal(result.rows[1].owner_id, STAGE10_TEST_NOTE_BACKUP.ownerId);
  assert.equal(result.rows[1].content, STAGE10_TEST_NOTE_BACKUP.content);
  assert.deepEqual(result.auditHistory, auditHistory);
  assert.equal(result.restoredId, STAGE10_TEST_NOTE_BACKUP.id);
});

test('single-note restore fails closed for an unverified backup, wrong owner or conflicting ID owner', () => {
  const args = { currentRows: [], auditHistory: [], authenticatedOwnerId: STAGE10_TEST_NOTE_BACKUP.ownerId };
  const badHash = { ...STAGE10_TEST_NOTE_BACKUP, content: 'tampered' };
  assert.equal(verifyNoteBackup(badHash), false);
  assert.throws(() => restoreOneNote({ ...args, backup: badHash }), /HASH_MISMATCH/u);
  assert.throws(() => restoreOneNote({ ...args, backup: STAGE10_TEST_NOTE_BACKUP, authenticatedOwnerId: 'a4000000-0000-4000-8000-000000000002' }), /OWNER_MISMATCH/u);
  const collision = { public_id: STAGE10_TEST_NOTE_BACKUP.id, owner_id: 'a4000000-0000-4000-8000-000000000002', title: '다른 소유자', content: '보존' };
  assert.throws(() => restoreOneNote({ ...args, backup: STAGE10_TEST_NOTE_BACKUP, currentRows: [collision] }), /ID_OWNER_CONFLICT/u);
});
