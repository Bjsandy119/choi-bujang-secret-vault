// Teacher access comes only from a verified server principal and a persisted relation.
export async function hasInstructorGrant(db, classId, verifiedUserId) {
  if (typeof classId !== 'string' || !classId || typeof verifiedUserId !== 'string' || !verifiedUserId) return false;
  const { data, error } = await db.from('class_instructors').select('class_id')
    .eq('class_id', classId).eq('instructor_id', verifiedUserId).maybeSingle();
  if (error) throw new Error('instructor_authorization_unavailable');
  return Boolean(data);
}

export function validAnnouncementUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
      || ['role', 'userId', 'instructorId', 'classId', 'class_id'].some((key) => Object.hasOwn(body, key))) return false;
  return typeof body.title === 'string' && Boolean(body.title.trim()) && body.title.length <= 200
    && typeof body.content === 'string' && Boolean(body.content.trim()) && body.content.length <= 10000;
}
