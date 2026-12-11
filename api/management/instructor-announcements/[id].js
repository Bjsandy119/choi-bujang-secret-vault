import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../../../src/verify-login.mjs';
import { authorizationForRequest } from '../../../src/auth-cookie.mjs';
import { hasInstructorGrant, validAnnouncementUpdate } from '../../../src/instructor-access.mjs';
import config from '../../../aleph.config.json' with { type: 'json' };

const noStore = (response) => {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('X-Content-Type-Options', 'nosniff');
};

export default async function handler(request, response) {
  noStore(response);
  if (!['GET', 'PUT', 'DELETE'].includes(request.method)) {
    response.setHeader('Allow', 'GET, PUT, DELETE');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return response.status(503).json({ error: 'DATA_SOURCE_NOT_CONFIGURED' });
  let principal;
  try {
    principal = await createLoginVerifier({ config, supabaseSecretKey: key })(authorizationForRequest(request));
  } catch { return response.status(503).json({ error: 'AUTH_VERIFICATION_UNAVAILABLE' }); }
  if (!principal?.userId) return response.status(401).json({ error: 'AUTH_REQUIRED' });
  const id = request.query?.id;
  if (typeof id !== 'string' || !id || id.length > 128 || /[/?#]/u.test(id)) {
    return response.status(400).json({ error: 'INVALID_ANNOUNCEMENT_ID' });
  }
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
  try {
    const { data: announcement, error: lookupError } = await db.from('instructor_announcements')
      .select('id,class_id,title,content,created_at').eq('id', id).maybeSingle();
    if (lookupError) return response.status(500).json({ error: 'ANNOUNCEMENTS_UNAVAILABLE' });
    if (!announcement) return response.status(404).json({ error: 'ANNOUNCEMENT_NOT_FOUND' });
    // Authorization is granted only by the persisted class relation for this exact class and verified principal.
    let authorized;
    try { authorized = await hasInstructorGrant(db, announcement.class_id, principal.userId); }
    catch { return response.status(500).json({ error: 'AUTHORIZATION_UNAVAILABLE' }); }
    if (!authorized) return response.status(403).json({ error: 'FORBIDDEN' });
    if (request.method === 'GET') return response.status(200).json(announcement);
    if (request.method === 'PUT') {
      const body = request.body && typeof request.body === 'object' ? request.body : {};
      if (!validAnnouncementUpdate(body)) return response.status(400).json({ error: 'INVALID_ANNOUNCEMENT' });
      const { title, content } = body;
      const { data, error } = await db.from('instructor_announcements').update({ title: title.trim(), content: content.trim() })
        .eq('id', id).eq('class_id', announcement.class_id).select('id,class_id,title,content,created_at').maybeSingle();
      if (error) return response.status(500).json({ error: 'ANNOUNCEMENTS_UNAVAILABLE' });
      if (!data) return response.status(404).json({ error: 'ANNOUNCEMENT_NOT_FOUND' });
      return response.status(200).json(data);
    }
    const { data, error } = await db.from('instructor_announcements').delete()
      .eq('id', id).eq('class_id', announcement.class_id).select('id').maybeSingle();
    if (error) return response.status(500).json({ error: 'ANNOUNCEMENTS_UNAVAILABLE' });
    if (!data) return response.status(404).json({ error: 'ANNOUNCEMENT_NOT_FOUND' });
    return response.status(200).json({ deleted: id });
  } catch { return response.status(500).json({ error: 'ANNOUNCEMENTS_UNAVAILABLE' }); }
}
