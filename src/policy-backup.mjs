import { createHash } from 'node:crypto';

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const cloneJson = (value) => JSON.parse(JSON.stringify(value));
function normalizeJson(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map(normalizeJson);
  if (!isRecord(value)) throw new TypeError('POLICY_MUST_BE_JSON');
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, normalizeJson(value[key])]));
}
const canonical = (value) => JSON.stringify(normalizeJson(value));
const hash = (value) => createHash('sha256').update(canonical(value), 'utf8').digest('hex');

export function createPolicyBackup(policy) {
  if (!isRecord(policy)) throw new TypeError('POLICY_MUST_BE_OBJECT');
  const snapshot = normalizeJson(policy);
  return Object.freeze({ schema: 'byteback.safe-policy.v1', policy: snapshot, sha256: hash(snapshot) });
}

export function verifyPolicyBackup(backup) {
  if (!isRecord(backup) || backup.schema !== 'byteback.safe-policy.v1' || !isRecord(backup.policy)
      || typeof backup.sha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(backup.sha256)) return false;
  try { return hash(backup.policy) === backup.sha256; } catch { return false; }
}

function collectDiff(before, after, path, changes) {
  if (canonical(before) === canonical(after)) return;
  if (isRecord(before) && isRecord(after)) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
    for (const key of keys) collectDiff(before[key], after[key], path ? path + '.' + key : key, changes);
    return;
  }
  if (Array.isArray(before) && Array.isArray(after) && before.length === after.length) {
    for (let index = 0; index < before.length; index += 1) {
      collectDiff(before[index], after[index], path + '[' + index + ']', changes);
    }
    return;
  }
  changes.push({ path, before: cloneJson(before), after: cloneJson(after) });
}

export function diffPolicyCopies(backup, trialPolicy) {
  if (!verifyPolicyBackup(backup)) throw new Error('POLICY_BACKUP_MISSING_OR_HASH_MISMATCH');
  if (!isRecord(trialPolicy)) throw new TypeError('TRIAL_POLICY_MUST_BE_OBJECT');
  const changes = [];
  collectDiff(backup.policy, normalizeJson(trialPolicy), '', changes);
  return changes;
}

export function restorePolicyCopy(backup, trialPolicy, auditHistory = []) {
  if (!verifyPolicyBackup(backup)) throw new Error('POLICY_BACKUP_MISSING_OR_HASH_MISMATCH');
  if (!Array.isArray(auditHistory)) throw new TypeError('AUDIT_HISTORY_MUST_BE_ARRAY');
  const changedPaths = diffPolicyCopies(backup, trialPolicy).map((item) => item.path);
  return {
    policy: cloneJson(backup.policy),
    auditHistory: cloneJson(auditHistory),
    restoredFromHash: backup.sha256,
    changedPaths,
  };
}
