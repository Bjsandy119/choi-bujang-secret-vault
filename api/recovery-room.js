import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { authorizationForRequest } from '../src/auth-cookie.mjs';
import { deviceFingerprintHash, findDeviceApproval } from '../src/device-approval.mjs';
import { detect } from '../src/detect.mjs';
import { buildRecoveryRoomSnapshot } from '../src/recovery-room.mjs';
import config from '../aleph.config.json' with { type: 'json' };

const noStore = (response) => {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('X-Content-Type-Options', 'nosniff');
};
const errorResponse = (response, status, error) => response.status(status).json({ error });
function correlationId(request) {
  const value = request.headers?.['x-request-id'] ?? request.headers?.['X-Request-ID'];
  return typeof value === 'string' && /^[A-Za-z0-9._:-]{1,128}$/u.test(value) ? value : randomUUID();
}

export default async function handler(request, response) {
  noStore(response);
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return errorResponse(response, 405, 'METHOD_NOT_ALLOWED');
  }
  if (!Number.isInteger(config.step) || config.step < 12) return errorResponse(response, 404, 'RECOVERY_ROOM_NOT_CONFIGURED');
  const supabaseUrl = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) return errorResponse(response, 503, 'DATA_SOURCE_NOT_CONFIGURED');
  let principal;
  try {
    const verify = createLoginVerifier({ config, supabaseSecretKey: secretKey });
    principal = await verify(authorizationForRequest(request));
  } catch {
    return errorResponse(response, 503, 'AUTH_VERIFICATION_UNAVAILABLE');
  }
  if (principal?.kind !== 'student' || typeof principal.userId !== 'string') return errorResponse(response, 401, 'AUTH_REQUIRED');

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  try {
    const fingerprintHash = deviceFingerprintHash(request, process.env.DEVICE_FINGERPRINT_SECRET || secretKey);
    const device = await findDeviceApproval(supabase, principal.userId, fingerprintHash);
    if (!device.registered) return errorResponse(response, 403, 'DEVICE_NOT_REGISTERED');

    let recovery = { status: 'unavailable', count: null, version: null, backedUpAt: null };
    const { data, error, count } = await supabase.from('stage10_note_backups')
      .select('backup_version,backed_up_at', { count: 'exact' })
      .eq('owner_id', principal.userId)
      .order('backed_up_at', { ascending: false }).limit(1);
    if (!error) {
      const row = Array.isArray(data) ? data[0] : null;
      recovery = {
        status: count > 0 ? 'available' : 'empty',
        count: Number.isInteger(count) ? count : (row ? 1 : 0),
        version: Number.isInteger(row?.backup_version) ? row.backup_version : null,
        backedUpAt: typeof row?.backed_up_at === 'string' ? row.backed_up_at : null,
      };
    }
    const report = buildRecoveryRoomSnapshot({
      requestId: correlationId(request), observedAt: new Date().toISOString(), step: config.step,
      device, recovery, detection: detect([]),
    });
    response.setHeader('X-Request-ID', report.requestId);
    return response.status(200).json(report);
  } catch {
    return errorResponse(response, 503, 'RECOVERY_ROOM_UNAVAILABLE');
  }
}
