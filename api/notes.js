import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { authorizationForRequest } from '../src/auth-cookie.mjs';
import { deviceFingerprintHash, findDeviceApproval } from '../src/device-approval.mjs';
import config from '../aleph.config.json' with { type: 'json' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const noStore = (response) => {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('X-Content-Type-Options', 'nosniff');
};
const noteShape = (row) => ({ id: row.public_id, title: row.title, body: row.content });

export default async function handler(request, response) {
  noStore(response);
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST');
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
  // Only a verified student principal may read or create notes; request.body.role is ignored.
  if (principal?.kind !== 'student' || !UUID.test(principal.userId ?? '')) {
    return response.status(401).json({ error: 'AUTH_REQUIRED' });
  }
  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  try {
    const deviceHash = deviceFingerprintHash(request, process.env.DEVICE_FINGERPRINT_SECRET || secretKey);
    const device = await findDeviceApproval(supabase, principal.userId, deviceHash);
    if (!device.registered) return response.status(403).json({ error: 'DEVICE_NOT_REGISTERED', status: device.status });
    if (request.method === 'GET') {
      const { data, error } = await supabase.from('notes')
        .select('public_id,title,content').eq('owner_id', principal.userId)
        .order('created_at', { ascending: true });
      if (error) return response.status(500).json({ error: 'NOTES_UNAVAILABLE' });
      return response.status(200).json({ notes: (data ?? []).map(noteShape) });
    }
    const body = request.body && typeof request.body === 'object' ? request.body : {};
    const { title, body: content } = body;
    if (typeof title !== 'string' || !title.trim() || title.length > 200
        || typeof content !== 'string' || !content.trim() || content.length > 10000) {
      return response.status(400).json({ error: 'INVALID_NOTE' });
    }
    const id = body.id === undefined ? randomUUID() : body.id;
    if (typeof id !== 'string' || !UUID.test(id)) return response.status(400).json({ error: 'INVALID_NOTE_ID' });
    const { data, error } = await supabase.from('notes').insert({
      public_id: id, owner_id: principal.userId, title: title.trim(), content: content.trim(),
    }).select('public_id,title,content').single();
    if (error?.code === '23505') return response.status(409).json({ error: 'NOTE_ID_EXISTS' });
    if (error || !data) return response.status(500).json({ error: 'NOTES_UNAVAILABLE' });
    return response.status(201).json(noteShape(data));
  } catch {
    return response.status(500).json({ error: 'NOTES_UNAVAILABLE' });
  }
}

