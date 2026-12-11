export function scopeNoteToOwner(query, noteId, verifiedUserId) {
  return query.eq('public_id', noteId).eq('owner_id', verifiedUserId);
}
