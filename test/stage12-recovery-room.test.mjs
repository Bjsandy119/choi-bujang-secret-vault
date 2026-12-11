import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RULE_IDS } from '../src/decider.mjs';
import { buildRecoveryRoomSnapshot, isSyntheticNotRun } from '../src/recovery-room.mjs';
import { runAttackChecks } from '../src/attack-check.mjs';

const root = process.cwd();
const input = () => ({
  requestId: 'req-stage12-test-1', observedAt: '2026-12-11T05:00:00.000Z', step: 12,
  device: { status: 'approved', registered: true, requestId: 'private-device-request-id' },
  recovery: { status: 'available', count: 1, version: 1, backedUpAt: '2026-12-11T04:00:00.000Z', content: 'PRIVATE_NOTE_BODY', ownerId: 'private-owner-id', hash: 'private-hash' },
  detection: { action: 'observe' },
});

test('operations report reflects the real rule catalog and marks empty detection/revocation honestly', () => {
  const result = buildRecoveryRoomSnapshot(input());
  assert.equal(result.schema, 'aleph.recovery-room.v1');
  assert.deepEqual(result.decisionEngine.ruleIds, RULE_IDS);
  assert.equal(result.detection.eventSourceConnected, false);
  assert.equal(result.detection.observedEventCount, 0);
  assert.equal(result.detection.actualAction, 'no_live_events_observed');
  assert.equal(result.revocation.status, 'not_executed');
  assert.equal(result.deviceApproval.status, 'approved');
  assert.equal(result.recovery.backupCount, 1);
  assert.equal(result.recovery.latestVersion, 1);
  assert.equal(result.recovery.contentExposed, false);
  assert.equal(result.recovery.identifiersExposed, false);
  const text = JSON.stringify(result);
  for (const secret of ['PRIVATE_NOTE_BODY', 'private-owner-id', 'private-hash', 'private-device-request-id']) assert.equal(text.includes(secret), false);
});

test('report rejects bad request identifiers and never upgrades unrun attack cases', () => {
  assert.throws(() => buildRecoveryRoomSnapshot({ ...input(), requestId: 'bad id' }), /INVALID_REQUEST_ID/u);
  const result = buildRecoveryRoomSnapshot({ ...input(), device: { status: 'unregistered', registered: false }, recovery: { status: 'empty', count: 0 } });
  assert.equal(result.deviceApproval.registered, false);
  assert.equal(result.finalAssault.caseCount, 41);
  assert.equal(result.finalAssault.studentRunStatus, 'not_run_by_student');
  assert.equal(result.finalAssault.judgeStatus, 'separate_aleph_judgment');
  assert.equal(isSyntheticNotRun({ status: 'not_run', actual: null, requestId: null, observedAt: null }), true);
  assert.equal(isSyntheticNotRun({ status: 'passed', actual: 'HTTP 200', requestId: 'r1', observedAt: 'now' }), false);
});

test('server API is login/device gated and selects recovery metadata only', async () => {
  const api = await readFile(join(root, 'api', 'recovery-room.js'), 'utf8');
  assert.match(api, /createLoginVerifier/u);
  assert.match(api, /findDeviceApproval/u);
  assert.match(api, /if \(!device\.registered\)/u);
  assert.match(api, /select\('backup_version,backed_up_at'/u);
  assert.match(api, /\.eq\('owner_id', principal\.userId\)/u);
  assert.doesNotMatch(api, /select\([^)]*(?:content|owner_id|fingerprint_hash)/iu);
});

test('dashboard only shows sanitized live outcomes and labels the 41-case suite separately', async () => {
  const html = await readFile(join(root, 'public', 'recovery-room.html'), 'utf8');
  assert.match(html, /X-Request-ID/u);
  assert.match(html, /requestId/u);
  assert.match(html, /observedAt/u);
  assert.match(html, /41종 총공세/u);
  assert.match(html, /본문 미열람/u);
  assert.doesNotMatch(html, /\b(?:localStorage|sessionStorage|innerHTML)\b/u);
});

test('stage 12 bundle self-check is local and not an ALEPH verdict', async () => {
  const checks = await runAttackChecks({ step: 12 });
  assert.equal(checks.length, 2);
  assert.equal(checks.every((item) => item.attackId && item.expected && item.observed), true);
  assert.equal(checks.some((item) => /ALEPH 심판 통과/u.test(item.observed)), false);
});
