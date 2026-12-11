import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { diffPolicyCopies, restorePolicyCopy, verifyPolicyBackup } from '../src/policy-backup.mjs';
import { restoreOneNote } from '../src/note-recovery.mjs';
import { STAGE10_TEST_NOTE_BACKUP } from '../test/fixtures/stage10-note-backup.mjs';

const root = resolve(import.meta.dirname, '..');

export async function runStageTenSelfCheck() {
  const backup = JSON.parse(await readFile(resolve(root, 'backups/stage10-safe-policy.json'), 'utf8'));
  assert.equal(verifyPolicyBackup(backup), true, 'verified policy backup hash');

  const trial = structuredClone(backup.policy);
  trial.allowedRoutes[0] = 'GET /api/notes';
  const differences = diffPolicyCopies(backup, trial);
  assert.deepEqual(differences.map((item) => item.path), ['allowedRoutes[0]']);

  const auditHistory = [{ id: 'synthetic-audit-1', event: 'keep-history' }];
  const restoredPolicy = restorePolicyCopy(backup, trial, auditHistory);
  assert.deepEqual(restoredPolicy.policy, backup.policy);
  assert.deepEqual(restoredPolicy.auditHistory, auditHistory);

  const otherNote = {
    public_id: 'a4000000-0000-4000-8000-000000000001',
    owner_id: 'a4000000-0000-4000-8000-000000000002',
    title: 'A 가상 메모', content: '보존',
  };
  const damagedTarget = {
    public_id: STAGE10_TEST_NOTE_BACKUP.id,
    owner_id: STAGE10_TEST_NOTE_BACKUP.ownerId,
    title: '시험 변조', content: '시험용 변조 내용',
  };
  const restoredNote = restoreOneNote({
    backup: STAGE10_TEST_NOTE_BACKUP,
    currentRows: [otherNote, damagedTarget],
    auditHistory,
    authenticatedOwnerId: STAGE10_TEST_NOTE_BACKUP.ownerId,
  });
  assert.deepEqual(restoredNote.rows[0], otherNote);
  assert.equal(restoredNote.rows[1].content, STAGE10_TEST_NOTE_BACKUP.content);
  assert.deepEqual(restoredNote.auditHistory, auditHistory);

  return [
    { attackId: 'policy_backup_hash_verified', expected: '사전 안전 정책 사본 해시 일치', observed: 'SHA-256 검증 통과 · ' + backup.sha256.slice(0, 12) },
    { attackId: 'policy_trial_diff_only', expected: '시험 사본에서 바뀐 항목만 확인', observed: 'allowedRoutes[0] 한 항목만 변경됨' },
    { attackId: 'policy_restore_preserves_audit', expected: '검증 사본 복원, 다른 정책과 감사 이력 보존', observed: '정책 복원 및 감사 이력 보존 자체점검 통과' },
    { attackId: 'note_restore_fixture_isolated', expected: '가상 메모 한 건만 복원하고 다른 메모·감사 이력 보존', observed: '합성 fixture 자체점검 통과 · 실계정 POST 호출은 별도 미실행' },
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const checks = await runStageTenSelfCheck();
  console.log(JSON.stringify(checks, null, 2));
}
