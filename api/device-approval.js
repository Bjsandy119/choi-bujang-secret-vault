import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { authorizationForRequest } from '../src/auth-cookie.mjs';
import { deviceFingerprintHash, findDeviceApproval, requestDeviceApproval } from '../src/device-approval.mjs';
import config from '../aleph.config.json' with { type: 'json' };
const noStore = (response) => { response.setHeader('Cache-Control', 'no-store, max-age=0'); response.setHeader('X-Content-Type-Options', 'nosniff'); };
const jsonError = (response, status, error) => response.status(status).json({ error });
function sameOrigin(request) { const origin = request.headers?.origin; if (!origin) return true; try { const parsed = new URL(origin); return parsed.protocol === 'https:' && parsed.host === request.headers?.host; } catch { return false; } }
export default async function handler(request, response) {
  noStore(response);
  if (!['GET', 'POST'].includes(request.method)) { response.setHeader('Allow', 'GET, POST'); return jsonError(response, 405, 'METHOD_NOT_ALLOWED'); }
  if (!sameOrigin(request)) return jsonError(response, 403, 'ORIGIN_NOT_ALLOWED');
  const supabaseUrl = process.env.SUPABASE_URL; const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) return jsonError(response, 503, 'DEVICE_APPROVAL_NOT_CONFIGURED');
  let principal;
  try { const verify = createLoginVerifier({ config, supabaseSecretKey: secretKey }); principal = await verify(authorizationForRequest(request)); }
  catch { return jsonError(response, 503, 'AUTH_VERIFICATION_UNAVAILABLE'); }
  if (principal?.kind !== 'student' || typeof principal.userId !== 'string') return jsonError(response, 401, 'AUTH_REQUIRED');
  try {
    const supabase = createClient(supabaseUrl, secretKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
    const fingerprintHash = deviceFingerprintHash(request, process.env.DEVICE_FINGERPRINT_SECRET || secretKey);
    const state = request.method === 'POST'
      ? await requestDeviceApproval(supabase, principal.userId, fingerprintHash)
      : await findDeviceApproval(supabase, principal.userId, fingerprintHash);
    return response.status(200).json({ status: state.status, registered: state.registered, requestId: state.requestId });
  } catch (error) {
    const status = error?.message === 'DEVICE_APPROVAL_UNAVAILABLE' ? 503 : 400;
    return jsonError(response, status, status === 503 ? 'DEVICE_APPROVAL_UNAVAILABLE' : 'DEVICE_CHECK_FAILED');
  }
}
