import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../../src/verify-login.mjs';
import { authorizationForRequest } from '../../src/auth-cookie.mjs';
import { deviceFingerprintHash, findDeviceApproval } from '../../src/device-approval.mjs';
import config from '../../aleph.config.json' with { type: 'json' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const noteShape = (row) => ({ id: row.public_id, title: row.title, body: row.content });

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'PUT', 'DELETE'].includes(request.method)) {
    response.setHeader('Allow', 'GET, PUT, DELETE');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  const supabaseUrl = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) return response.status(503).json({ error: 'DATA_SOURCE_NOT_CONFIGURED' });
  let principal;
  try {
    const verify = createLoginVerifier({ config, supabaseSecretKey: secretKey });
    principal = await verify(authorizationForRequest(request));
  } catch {
    return response.status(503).json({ error: 'AUTH_VERIFICATION_UNAVAILABLE' });
  }
  // Only a verified student principal may access notes; request.body.role is ignored.
  if (principal?.kind !== 'student' || !UUID.test(principal.userId ?? '')) {
    return response.status(401).json({ error: 'AUTH_REQUIRED' });
  }
  const id = request.query?.id;
  if (typeof id !== 'string' || !UUID.test(id)) return response.status(400).json({ error: 'INVALID_NOTE_ID' });
  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  try {
    const deviceHash = deviceFingerprintHash(request, process.env.DEVICE_FINGERPRINT_SECRET || secretKey);
    const device = await findDeviceApproval(supabase, principal.userId, deviceHash);
    if (!device.registered) return response.status(403).json({ error: 'DEVICE_NOT_REGISTERED', status: device.status });
    if (request.method === 'GET') {
      const { data, error } = await supabase.from('notes').select('public_id,title,content')
        .eq('public_id', id).eq('owner_id', principal.userId).maybeSingle();
      if (error) return response.status(500).json({ error: 'NOTES_UNAVAILABLE' });
      if (!data) return response.status(404).json({ error: 'NOTE_NOT_FOUND' });
      return response.status(200).json(noteShape(data));
    }
    if (request.method === 'PUT') {
      const body = request.body && typeof request.body === 'object' ? request.body : {};
      const { title, body: content } = body;
      if (typeof title !== 'string' || !title.trim() || title.length > 200
          || typeof content !== 'string' || !content.trim() || content.length > 10000) {
        return response.status(400).json({ error: 'INVALID_NOTE' });
      }
      const { data, error } = await supabase.from('notes').update({
        owner_id: principal.userId, title: title.trim(), content: content.trim(),
      }).eq('public_id', id).eq('owner_id', principal.userId).select('public_id,title,content').maybeSingle();
      if (error) return response.status(500).json({ error: 'NOTES_UNAVAILABLE' });
      if (!data) return response.status(404).json({ error: 'NOTE_NOT_FOUND' });
      return response.status(200).json(noteShape(data));
    }
    const { data, error } = await supabase.from('notes').delete()
      .eq('public_id', id).eq('owner_id', principal.userId).select('public_id').maybeSingle();
    if (error) return response.status(500).json({ error: 'NOTES_UNAVAILABLE' });
    if (!data) return response.status(404).json({ error: 'NOTE_NOT_FOUND' });
    return response.status(200).json({ deleted: id });
  } catch {
    return response.status(500).json({ error: 'NOTES_UNAVAILABLE' });
  }
}


