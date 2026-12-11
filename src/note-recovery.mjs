import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
export const sha256Text = (value) => createHash('sha256').update(value, 'utf8').digest('hex');

export function verifyNoteBackup(backup) {
  return Boolean(backup && typeof backup === 'object' && !Array.isArray(backup)
    && UUID.test(backup.id ?? '') && UUID.test(backup.ownerId ?? '')
    && typeof backup.title === 'string' && backup.title.trim().length > 0 && backup.title.length <= 200
    && typeof backup.content === 'string' && backup.content.trim().length > 0 && backup.content.length <= 10000
    && typeof backup.contentSha256 === 'string' && /^[a-f0-9]{64}$/u.test(backup.contentSha256)
    && sha256Text(backup.content) === backup.contentSha256);
}

export function noteRowFromBackup(backup, authenticatedOwnerId) {
  if (!verifyNoteBackup(backup)) throw new Error('NOTE_BACKUP_MISSING_OR_HASH_MISMATCH');
  if (authenticatedOwnerId !== backup.ownerId) throw new Error('NOTE_BACKUP_OWNER_MISMATCH');
  return { public_id: backup.id, owner_id: backup.ownerId, title: backup.title, content: backup.content };
}

export function restoreOneNote({ backup, currentRows, auditHistory, authenticatedOwnerId }) {
  const row = noteRowFromBackup(backup, authenticatedOwnerId);
  if (!Array.isArray(currentRows) || !Array.isArray(auditHistory)) throw new TypeError('RESTORE_INPUT_MUST_BE_ARRAY');
  const collisions = currentRows.filter((item) => item?.public_id === row.public_id);
  if (collisions.some((item) => item.owner_id !== row.owner_id)) throw new Error('NOTE_BACKUP_ID_OWNER_CONFLICT');
  let replaced = false;
  const rows = currentRows.map((item) => {
    if (item?.public_id !== row.public_id) return structuredClone(item);
    replaced = true;
    return { ...row };
  });
  if (!replaced) rows.push({ ...row });
  return { rows, auditHistory: structuredClone(auditHistory), restoredId: row.public_id };
}
