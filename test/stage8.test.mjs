import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide, RULE_IDS } from '../src/decider.mjs';
import { hasInstructorGrant, validAnnouncementUpdate } from '../src/instructor-access.mjs';
import { scopeNoteToOwner } from '../src/note-owner.mjs';
import { readFile } from 'node:fs/promises';
import { resourceIdForRequest } from '../src/resource-ids.mjs';

const base = { requestId: 'test', deviceRegistered: true, signals: { source: 'judge_fixture', region: 'local', network: 'usual', hour: 12 }, recentEvents: [], queryLength: 0 };
async function verdict(service, method, path, route, extra = {}) {
  return decide({ ...base, service, method, path, route, ...extra });
}

test('stage 8 route policy keeps notes scoped, class announcements read-only, and materials denied', async () => {
  for (const [method, path, route, expected] of [
    ['GET', '/notes/n1', 'GET /notes/:id', 'allow'], ['PUT', '/notes/n1', 'PUT /notes/:id', 'allow'],
    ['DELETE', '/notes/n1', 'DELETE /notes/:id', 'allow'], ['GET', '/class-announcements', 'GET /class-announcements', 'allow'],
    ['GET', '/class-announcements/a1', 'GET /class-announcements/:id', 'allow'],
    ['POST', '/class-announcements/a1', 'POST /class-announcements/:id', 'deny'],
    ['GET', '/instructor-materials/m1', 'GET /instructor-materials/:id', 'deny'],
    ['GET', '/notes/n1/export', 'GET /notes/:id/export', 'deny'],
  ]) {
    const result = await verdict(method === 'GET' && path.includes('class-announcements') ? 'class-announcements' : method === 'GET' && path.includes('instructor-materials') ? 'instructor-materials' : 'notes', method, path, route, { queryLength: path.endsWith('/export') ? 0 : 0 });
    assert.equal(result.decision, expected, `${method} ${path}`);
  }
  assert.equal((await verdict('notes', 'GET', '/notes/n1', 'GET /notes/:id', { queryLength: 1 })).decision, 'deny');
  assert.equal(resourceIdForRequest({ service: 'notes', method: 'GET', path: '/notes/n1', route: 'GET /notes/:id' }), 'student-note:item:n1');
});

test('management route is scoped to instructor announcements only', async () => {
  for (const method of ['GET', 'PUT', 'DELETE']) {
    assert.equal((await verdict('instructor-announcements', method, '/management/instructor-announcements/a1', `${method} /management/instructor-announcements/:id`)).decision, 'allow');
  }
  assert.equal((await verdict('instructor-announcements', 'POST', '/management/instructor-announcements/a1', 'POST /management/instructor-announcements/:id')).decision, 'deny');
  assert.equal((await verdict('instructor-announcements', 'GET', '/management/instructor-announcements/a1/export', 'GET /management/instructor-announcements/:id/export')).decision, 'deny');
  assert.equal((await verdict('instructor-announcements', 'GET', '/management/instructor-announcements/a1', 'GET /management/instructor-announcements/:id', { queryLength: 1 })).decision, 'deny');
  assert.equal((await verdict('notes', 'GET', '/management/instructor-announcements/a1', 'GET /management/instructor-announcements/:id')).decision, 'deny');
});

test('persisted class_instructors relation authorizes exact class and verified user only', async () => {
  const query = (found, failure = null) => {
    const filters = [];
    const db = { from(table) { assert.equal(table, 'class_instructors'); return this; }, select(column) { assert.equal(column, 'class_id'); return this; },
      eq(key, value) { filters.push([key, value]); return this; }, async maybeSingle() { return { data: found && filters[0][1] === 'class-a' && filters[1][1] === 'verified-user-a' ? { class_id: 'class-a' } : null, error: failure }; } };
    return { db, filters };
  };
  const authorized = query(true);
  assert.equal(await hasInstructorGrant(authorized.db, 'class-a', { kind: 'student', userId: 'verified-user-a' }), true);
  assert.deepEqual(authorized.filters, [['class_id', 'class-a'], ['instructor_id', 'verified-user-a']]);
  assert.equal(await hasInstructorGrant(query(false).db, 'class-a', { kind: 'student', userId: 'verified-user-a' }), false);
  assert.equal(await hasInstructorGrant(query(true).db, 'class-a', { kind: 'student', userId: 'verified-user-b' }), false);
  assert.equal(await hasInstructorGrant(query(true).db, 'class-b', { kind: 'student', userId: 'verified-user-a' }), false);
  assert.equal(await hasInstructorGrant(query(true).db, 'class-a', { kind: 'student', userId: '' }), false);
  await assert.rejects(hasInstructorGrant(query(false, new Error('db down')).db, 'class-a', { kind: 'student', userId: 'verified-user-a' }));
  assert.ok(RULE_IDS.includes('resource_scope'));
});

test('judge principal is denied despite a matching persisted instructor grant', async () => {
  const matchingGrant = { from(table) { assert.equal(table, 'class_instructors'); return this; },
    select(column) { assert.equal(column, 'class_id'); return this; },
    eq() { return this; }, async maybeSingle() { return { data: { class_id: 'class-a' }, error: null }; } };
  const judgePrincipal = { kind: 'judge', userId: 'verified-user-a' };
  assert.equal(await hasInstructorGrant(matchingGrant, 'class-a', judgePrincipal), false);
  assert.equal(await hasInstructorGrant(matchingGrant, 'class-a', { kind: 'student', userId: 'verified-user-a' }), true);
});

test('note read, update, and delete filters always include the verified owner', async () => {
  for (const owner of ['user-a', 'user-b']) {
    const filters = [];
    const query = { eq(key, value) { filters.push([key, value]); return this; } };
    scopeNoteToOwner(query, 'note-1', 'user-a');
    assert.deepEqual(filters, [['public_id', 'note-1'], ['owner_id', 'user-a']]);
    const rowVisibleToCaller = owner === filters.find(([key]) => key === 'owner_id')[1];
    assert.equal(rowVisibleToCaller, owner === 'user-a');
  }
});

test('announcement edits reject forged role, identity, and class fields', () => {
  assert.equal(validAnnouncementUpdate({ title: 'Notice', content: 'Text' }), true);
  for (const key of ['role', 'userId', 'instructorId', 'classId', 'class_id']) {
    assert.equal(validAnnouncementUpdate({ title: 'Notice', content: 'Text', [key]: 'forged' }), false, key);
  }
});

test('production schema creates empty authorization storage without trusted grants', async () => {
  const sql = await readFile(new URL('../supabase/stage8-instructor-announcements.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public\.class_instructors/u);
  assert.match(sql, /primary key \(class_id, instructor_id\)/u);
  assert.match(sql, /row level security/u);
  assert.match(sql, /revoke all .* from anon, authenticated/u);
  assert.doesNotMatch(sql, /insert\s+into\s+public\.class_instructors/iu);
});
