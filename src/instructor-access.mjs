// Teacher access comes only from a verified server principal and a persisted relation.
export async function hasInstructorGrant(db, classId, principal) {
  if (principal?.kind !== 'student' || typeof classId !== 'string' || !classId
      || typeof principal.userId !== 'string' || !principal.userId) return false;
  const { data, error } = await db.from('class_instructors').select('class_id')
    .eq('class_id', classId).eq('instructor_id', principal.userId).maybeSingle();
  if (error) throw new Error('instructor_authorization_unavailable');
  return Boolean(data);
}

export function validAnnouncementUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
      || ['role', 'userId', 'instructorId', 'classId', 'class_id'].some((key) => Object.hasOwn(body, key))) return false;
  return typeof body.title === 'string' && Boolean(body.title.trim()) && body.title.length <= 200
    && typeof body.content === 'string' && Boolean(body.content.trim()) && body.content.length <= 10000;
}
