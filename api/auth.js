import { createClient } from '@supabase/supabase-js';
import config from '../aleph.config.json' with { type: 'json' };
import { authorizationForRequest, clearSessionCookie, setSessionCookie } from '../src/auth-cookie.mjs';
import { createLoginVerifier } from '../src/verify-login.mjs';

const noStore = (response) => {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('X-Content-Type-Options', 'nosniff');
};
const jsonError = (response, status, error) => response.status(status).json({ error });

function sameOrigin(request) {
  const origin = request.headers?.origin;
  if (!origin) return true;
  try { const parsed = new URL(origin); return parsed.protocol === 'https:' && parsed.host === request.headers?.host; }
  catch { return false; }
}

export default async function handler(request, response) {
  noStore(response);
  const action = typeof request.query?.action === 'string' ? request.query.action : '';
  if (!['login', 'session', 'logout'].includes(action)) return jsonError(response, 404, 'NOT_FOUND');
  if (!sameOrigin(request)) return jsonError(response, 403, 'ORIGIN_NOT_ALLOWED');
  if (action === 'logout') {
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); return jsonError(response, 405, 'METHOD_NOT_ALLOWED'); }
    clearSessionCookie(response);
    return response.status(200).json({ signedOut: true });
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return jsonError(response, 503, 'AUTH_NOT_CONFIGURED');
  if (action === 'login') {
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); return jsonError(response, 405, 'METHOD_NOT_ALLOWED'); }
    const email = request.body?.email;
    const password = request.body?.password;
    if (typeof email !== 'string' || email.length > 320 || typeof password !== 'string' || password.length > 1024) return jsonError(response, 400, 'INVALID_CREDENTIALS');
    try {
      const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data?.session?.access_token || !data?.user?.id) return jsonError(response, 401, 'AUTH_FAILED');
      setSessionCookie(response, data.session.access_token, data.session.expires_in);
      return response.status(200).json({ user: { id: data.user.id } });
    } catch { return jsonError(response, 503, 'AUTH_UNAVAILABLE'); }
  }
  if (request.method !== 'GET') { response.setHeader('Allow', 'GET'); return jsonError(response, 405, 'METHOD_NOT_ALLOWED'); }
  try {
    const verify = createLoginVerifier({ config, supabaseSecretKey: key });
    const principal = await verify(authorizationForRequest(request));
    if (principal?.kind !== 'student') { clearSessionCookie(response); return jsonError(response, 401, 'AUTH_REQUIRED'); }
    return response.status(200).json({ user: { id: principal.userId } });
  } catch { clearSessionCookie(response); return jsonError(response, 503, 'AUTH_VERIFICATION_UNAVAILABLE'); }
}

