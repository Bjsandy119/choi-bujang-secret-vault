import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../../src/verify-login.mjs';
import { authorizationForRequest } from '../../src/auth-cookie.mjs';
import config from '../../aleph.config.json' with { type: 'json' };

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (request.method !== 'GET') { response.setHeader('Allow', 'GET'); return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' }); }
  const url = process.env.SUPABASE_URL; const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return response.status(503).json({ error: 'DATA_SOURCE_NOT_CONFIGURED' });
  let principal;
  try { principal = await createLoginVerifier({ config, supabaseSecretKey: key })(authorizationForRequest(request)); }
  catch { return response.status(503).json({ error: 'AUTH_VERIFICATION_UNAVAILABLE' }); }
  if (!principal?.userId) return response.status(401).json({ error: 'AUTH_REQUIRED' });
  const id = request.query?.id;
  if (typeof id !== 'string' || !id || id.length > 128 || /[/?#]/u.test(id)) return response.status(400).json({ error: 'INVALID_ANNOUNCEMENT_ID' });
  try {
    const { data, error } = await createClient(url, key, { auth: { persistSession: false } })
      .from('class_announcements').select('id,class_id,title,content,created_at').eq('id', id).maybeSingle();
    if (error) return response.status(500).json({ error: 'ANNOUNCEMENTS_UNAVAILABLE' });
    if (!data) return response.status(404).json({ error: 'ANNOUNCEMENT_NOT_FOUND' });
    return response.status(200).json(data);
  } catch { return response.status(500).json({ error: 'ANNOUNCEMENTS_UNAVAILABLE' }); }
}
