import { createHmac, randomUUID } from 'node:crypto';

export const DEVICE_APPROVAL_TABLE = 'device_approvals';
function header(request, name) { const value = request?.headers?.[name] ?? request?.headers?.[name.toLowerCase()]; return typeof value === 'string' ? value : ''; }
export function deviceFingerprintHash(request, serverSecret) {
  if (typeof serverSecret !== 'string' || !serverSecret.trim()) throw new TypeError('device_fingerprint_secret_missing');
  const userAgent = header(request, 'user-agent').trim();
  const language = header(request, 'accept-language').trim();
  if (!userAgent || userAgent.length > 512 || language.length > 256) throw new TypeError('device_fingerprint_headers_invalid');
  // Server-derived HMAC only; no device key, fingerprint, or token is returned to or stored by browser code.
  return createHmac('sha256', serverSecret).update('v1\n' + userAgent + '\n' + language, 'utf8').digest('hex');
}
export function approvalStatusFromRow(row) {
  const requestId = typeof row?.request_id === 'string' ? row.request_id : null;
  if (row?.status === 'approved' && typeof row.approved_at === 'string' && row.approved_at) return { status: 'approved', registered: true, requestId };
  if (row?.status === 'pending') return { status: 'pending', registered: false, requestId };
  if (row?.status === 'denied') return { status: 'denied', registered: false, requestId };
  return { status: 'unregistered', registered: false, requestId: null };
}
export async function findDeviceApproval(supabase, userId, fingerprintHash) {
  const { data, error } = await supabase.from(DEVICE_APPROVAL_TABLE).select('request_id,status,approved_at')
    .eq('user_id', userId).eq('fingerprint_hash', fingerprintHash).maybeSingle();
  if (error) throw new Error('DEVICE_APPROVAL_UNAVAILABLE');
  return approvalStatusFromRow(data);
}
export async function requestDeviceApproval(supabase, userId, fingerprintHash, now = new Date()) {
  const { error } = await supabase.from(DEVICE_APPROVAL_TABLE).upsert({
    request_id: randomUUID(), user_id: userId, fingerprint_hash: fingerprintHash,
    status: 'pending', requested_at: now.toISOString(), approved_at: null,
  }, { onConflict: 'user_id,fingerprint_hash', ignoreDuplicates: true });
  if (error) throw new Error('DEVICE_APPROVAL_UNAVAILABLE');
  // A request never changes an existing status; only the server-side approval process can do that.
  return findDeviceApproval(supabase, userId, fingerprintHash);
}
