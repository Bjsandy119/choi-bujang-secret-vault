export const RESOURCE_IDS = Object.freeze({
  note: 'student-note',
  classAnnouncement: 'class-announcement',
  instructorMaterial: 'instructor-material',
});

const RESOURCE_ID_BY_ROUTE = Object.freeze({
  '/notes/:id': RESOURCE_IDS.note,
  '/class-announcements/:id': RESOURCE_IDS.classAnnouncement,
  '/instructor-materials/:id': RESOURCE_IDS.instructorMaterial,
});

const METHOD_PREFIX = /^(?:GET|POST|PUT|PATCH|DELETE)\s+/u;

function pathShape(route) {
  if (typeof route !== 'string') return null;
  const trimmed = route.trim();
  return METHOD_PREFIX.test(trimmed) ? trimmed.replace(METHOD_PREFIX, '') : trimmed;
}

export function resourceIdForRoute(route) {
  const shape = pathShape(route);
  return shape ? RESOURCE_ID_BY_ROUTE[shape] ?? null : null;
}

export function resourceIdForRequest(request) {
  if (!request || typeof request !== 'object') return null;
  const { route, path } = request;
  const typeId = resourceIdForRoute(route);
  const shape = pathShape(route);
  if (!typeId || !shape || typeof path !== 'string' || /[?#]/u.test(path)) return null;

  const routeParts = shape.split('/');
  const pathParts = path.split('/');
  if (routeParts.length !== pathParts.length) return null;

  let itemId = null;
  for (let index = 0; index < routeParts.length; index += 1) {
    if (routeParts[index] === ':id') {
      if (!pathParts[index] || pathParts[index] === '.' || pathParts[index] === '..') return null;
      itemId = pathParts[index];
    } else if (routeParts[index] !== pathParts[index]) {
      return null;
    }
  }
  return itemId ? typeId + ':' + itemId : null;
}

