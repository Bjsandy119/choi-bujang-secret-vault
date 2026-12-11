import { RULE_IDS } from './decider.mjs';

const DEVICE_STATUSES = new Set(['approved', 'pending', 'denied', 'unregistered']);
const RECOVERY_STATUSES = new Set(['available', 'empty', 'unavailable']);

export function buildRecoveryRoomSnapshot({ requestId, observedAt, step, device, recovery, detection }) {
  if (typeof requestId !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/u.test(requestId)) throw new TypeError('INVALID_REQUEST_ID');
  if (typeof observedAt !== 'string' || !Number.isFinite(Date.parse(observedAt))) throw new TypeError('INVALID_OBSERVED_AT');
  if (!Number.isInteger(step) || step < 12) throw new TypeError('STAGE_12_REQUIRED');
  const deviceStatus = DEVICE_STATUSES.has(device?.status) ? device.status : 'unregistered';
  const recoveryStatus = RECOVERY_STATUSES.has(recovery?.status) ? recovery.status : 'unavailable';
  const count = Number.isInteger(recovery?.count) && recovery.count >= 0 ? recovery.count : null;
  const version = Number.isInteger(recovery?.version) && recovery.version >= 0 ? recovery.version : null;
  const backedUpAt = typeof recovery?.backedUpAt === 'string' && Number.isFinite(Date.parse(recovery.backedUpAt))
    ? recovery.backedUpAt : null;
  return {
    schema: 'aleph.recovery-room.v1',
    requestId,
    observedAt,
    step,
    decisionEngine: { source: 'ALEPH SDP engine', studentAdapter: 'src/decider.mjs', ruleIds: [...RULE_IDS] },
    detection: {
      source: 'src/detect.mjs', eventSourceConnected: false, observedEventCount: 0,
      emptyInputSelfCheck: detection?.action === 'observe', actualAction: 'no_live_events_observed',
    },
    revocation: {
      status: 'not_executed', mode: 'proposal_only',
      explanation: '탐지기는 회수 제안만 만들며 이 화면은 세션이나 기기 권한을 변경하지 않습니다.',
    },
    deviceApproval: { status: deviceStatus, registered: deviceStatus === 'approved' && device?.registered === true },
    recovery: {
      status: recoveryStatus, backupCount: count, latestVersion: version,
      latestBackedUpAt: backedUpAt, contentExposed: false, identifiersExposed: false,
    },
    finalAssault: { caseCount: 41, studentRunStatus: 'not_run_by_student', judgeStatus: 'separate_aleph_judgment' },
  };
}

export function isSyntheticNotRun(row) {
  return Boolean(row && row.status === 'not_run' && row.actual === null && row.requestId === null && row.observedAt === null);
}
