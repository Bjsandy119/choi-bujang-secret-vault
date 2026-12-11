export const RESOURCE_IDS = Object.freeze({
  note: 'student-note',
  classAnnouncement: 'class-announcement',
  instructorMaterial: 'instructor-material',
});

const RESOURCE_ID_BY_ROUTE = Object.freeze({
  '/api/notes/:id': RESOURCE_IDS.note,
  '/api/class-announcements/:id': RESOURCE_IDS.classAnnouncement,
  '/api/instructor-materials/:id': RESOURCE_IDS.instructorMaterial,
});

export function resourceIdForRoute(route) {
  if (typeof route !== 'string') return null;
  const trimmed = route.trim();
  const methodPrefix = /^(?:GET|POST|PUT|PATCH|DELETE)\s+/u;
  const pathShape = methodPrefix.test(trimmed) ? trimmed.replace(methodPrefix, '') : trimmed;
  return RESOURCE_ID_BY_ROUTE[pathShape] ?? null;
}

