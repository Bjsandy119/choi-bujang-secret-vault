import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../../../src/verify-login.mjs';
import { authorizationForRequest } from '../../../src/auth-cookie.mjs';
import { deviceFingerprintHash, findDeviceApproval } from '../../../src/device-approval.mjs';
import config from '../../../aleph.config.json' with { type: 'json' };
import { noteRowFromBackup, verifyNoteBackup } from '../../../src/note-recovery.mjs';
import { STAGE10_NOTE_BACKUP_TABLE, STAGE10_RESTORE_TARGET_ID } from '../../../src/stage10-restore-target.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const noStore = (response) => {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('X-Content-Type-Options', 'nosniff');
};

export default async function handler(request, response) {
  noStore(response);
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  if (config.step < 10 || config.restoreRoute !== '/api/notes/restore/:id') {
    return response.status(404).json({ error: 'RESTORE_NOT_CONFIGURED' });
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
  if (principal?.kind !== 'student' || !UUID.test(principal.userId ?? '')) {
    return response.status(401).json({ error: 'AUTH_REQUIRED' });
  }
  const id = request.query?.id;
  if (typeof id !== 'string' || id !== STAGE10_RESTORE_TARGET_ID) {
    return response.status(404).json({ error: 'RESTORE_TARGET_NOT_FOUND' });
  }
  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  try {
    const deviceHash = deviceFingerprintHash(request, process.env.DEVICE_FINGERPRINT_SECRET || secretKey);
    const device = await findDeviceApproval(supabase, principal.userId, deviceHash);
    if (!device.registered) return response.status(403).json({ error: 'DEVICE_NOT_REGISTERED', status: device.status });
    const { data: backupRow, error: backupError } = await supabase.from(STAGE10_NOTE_BACKUP_TABLE)
      .select('public_id,owner_id,title,content,content_sha256').eq('public_id', id).maybeSingle();
    if (backupError) return response.status(500).json({ error: 'BACKUP_UNAVAILABLE' });
    if (!backupRow) return response.status(404).json({ error: 'RESTORE_BACKUP_NOT_FOUND' });
    const backup = {
      id: backupRow.public_id,
      ownerId: backupRow.owner_id,
      title: backupRow.title,
      content: backupRow.content,
      contentSha256: backupRow.content_sha256,
    };
    if (!verifyNoteBackup(backup)) return response.status(503).json({ error: 'BACKUP_HASH_INVALID' });
    if (principal.userId !== backup.ownerId) return response.status(404).json({ error: 'RESTORE_TARGET_NOT_FOUND' });
    const row = noteRowFromBackup(backup, principal.userId);
    const { data: existing, error: readError } = await supabase.from('notes')
      .select('public_id,owner_id').eq('public_id', id).maybeSingle();
    if (readError) return response.status(500).json({ error: 'RESTORE_UNAVAILABLE' });
    if (existing && existing.owner_id !== row.owner_id) {
      return response.status(409).json({ error: 'RESTORE_OWNER_CONFLICT' });
    }
    let result;
    if (existing) {
      const { data, error } = await supabase.from('notes').update({ title: row.title, content: row.content })
        .eq('public_id', id).eq('owner_id', row.owner_id).select('public_id').maybeSingle();
      if (error) return response.status(500).json({ error: 'RESTORE_UNAVAILABLE' });
      result = data;
    } else {
      const { data, error } = await supabase.from('notes').insert(row).select('public_id').maybeSingle();
      if (error?.code === '23505') return response.status(409).json({ error: 'RESTORE_TARGET_CHANGED' });
      if (error) return response.status(500).json({ error: 'RESTORE_UNAVAILABLE' });
      result = data;
    }
    if (!result) return response.status(409).json({ error: 'RESTORE_TARGET_CHANGED' });
    // Only the approved notes row is restored; no audit-history table or other note is modified.
    return response.status(200).json({ restored: true, id, contentHashVerified: true });
  } catch {
    return response.status(500).json({ error: 'RESTORE_UNAVAILABLE' });
  }
}
