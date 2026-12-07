// 학생의 직접 자기 점검입니다. 결과는 심판 판정이 아닙니다.
export async function runAttackChecks(config) {
  if (config.step === 1) return checkStageOne(config);
  if (config.step === 2) return checkStageTwo(config);
  if (config.step === 3) return checkStageThree(config);
  if (config.step === 4) return checkStageFour(config);
  throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
}

async function checkStageFour(config) {
  const app = appUrl(config);
  const options = { redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Accept: 'application/json' } };
  const anonymous = await fetch(new URL('/api/notes', app), options);
  let jsonError = false;
  try { const result = await anonymous.json(); jsonError = typeof result?.error === 'string'; } catch { }
  const anonymousDetail = await fetch(new URL('/api/notes/c11695b0-ce5b-446a-a23a-0f5a43cab39f', app), options);
  let detailJsonError = false;
  try { const result = await anonymousDetail.json(); detailJsonError = typeof result?.error === 'string'; } catch { }
  const staticResponse = await fetch(new URL('/data.json', app), options);
  const identityResponse = await fetch(new URL('/aleph.json', app), options);
  let identityStep = null;
  if (identityResponse.ok) {
    try { identityStep = (await identityResponse.json())?.step ?? null; } catch { }
  }
  const homepage = await fetch(new URL('/', app), options);
  const nosniff = homepage.headers.get('x-content-type-options')?.toLowerCase() === 'nosniff';
  return [
    { attackId: 'anonymous_api_read', expected: '비로그인 목록 요청은 401/403 JSON 오류',
      observed: 'HTTP ' + anonymous.status + ' · ' + (jsonError ? 'JSON 오류 코드 확인' : 'JSON 오류 코드 없음') },
    { attackId: 'anonymous_note_detail', expected: '비로그인 단건 요청은 401/403 JSON 오류',
      observed: 'HTTP ' + anonymousDetail.status + ' · ' + (detailJsonError ? 'JSON 오류 코드 확인' : 'JSON 오류 코드 없음') },
    { attackId: 'static_notes_removed', expected: '정적 /data.json이 없음',
      observed: staticResponse.status === 404 ? '정적 메모 없음 (HTTP 404)' : '정적 경로 HTTP ' + staticResponse.status },
    { attackId: 'deployment_identity', expected: '/aleph.json에 4단계 배포 식별 정보',
      observed: identityStep === 4 ? '배포 식별 파일에서 4단계 확인' : '/aleph.json HTTP ' + identityResponse.status + ' · 단계 ' + String(identityStep) },
    { attackId: 'response_security_header', expected: '첫 화면 X-Content-Type-Options: nosniff',
      observed: nosniff ? '첫 화면에 nosniff 적용' : '첫 화면 보안 헤더 없음' },
  ];
}

function appUrl(config) {
  let app;
  try { app = new URL(config.publicAppUrl); } catch {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (app.protocol !== 'https:' || app.username || app.password || app.search || app.hash
      || app.pathname !== '/' || app.hostname.endsWith('.example')) {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  return app;
}

async function checkStageOne(config) {
  const app = appUrl(config);
  if (typeof config.sampleMarker !== 'string' || !config.sampleMarker) throw new Error('가상 메모의 확인 표시를 넣어 주세요.');
  const response = await fetch(new URL('/data.json', app), { redirect: 'error', signal: AbortSignal.timeout(10000) });
  let visible = false;
  if (response.ok) {
    try {
      const data = await response.json();
      visible = data?.sampleMarker === config.sampleMarker && Array.isArray(data.notes) && data.notes.length > 0;
    } catch { }
  }
  return [{ attackId: 'anonymous_note_read', expected: '비로그인 화면에서 가상 메모 확인',
    observed: visible ? '비로그인 요청에서 가상 메모 표시 확인' : '비로그인 확인 표시 없음 (HTTP ' + response.status + ')'}];
}

async function checkStageTwo(config) {
  const app = appUrl(config);
  const options = { redirect: 'error', signal: AbortSignal.timeout(10000) };
  const staticResponse = await fetch(new URL('/data.json', app), options);
  let staticNoteCount = 0;
  if (staticResponse.ok) {
    try { const data = await staticResponse.json(); if (Array.isArray(data?.notes)) staticNoteCount = data.notes.length; } catch { }
  }
  const apiResponse = await fetch(new URL('/api/notes', app), options);
  let apiNoteCount = 0;
  if (apiResponse.ok) {
    try { const data = await apiResponse.json(); if (Array.isArray(data?.notes)) apiNoteCount = data.notes.length; } catch { }
  }
  return [
    { attackId: 'static_notes_removed', expected: '정적 /data.json에 가상 메모가 없음',
      observed: staticResponse.status === 404 || staticNoteCount === 0 ? '정적 메모 없음 (HTTP ' + staticResponse.status + ')'
        : '정적 응답에 메모 ' + staticNoteCount + '건이 남아 있음 (HTTP ' + staticResponse.status + ')'},
    { attackId: 'anonymous_api_read', expected: '2단계 공개 API가 가상 메모를 반환',
      observed: apiResponse.ok && apiNoteCount > 0 ? '비로그인 API에서 가상 메모 ' + apiNoteCount + '건 확인 (HTTP ' + apiResponse.status + ')'
        : '비로그인 API에서 메모 확인 실패 (HTTP ' + apiResponse.status + ')'},
  ];
}

async function checkStageThree(config) {
  const app = appUrl(config);
  const options = { redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Accept: 'application/json' } };
  const anonymous = await fetch(new URL('/api/notes', app), options);
  let jsonError = false;
  try { const result = await anonymous.json(); jsonError = typeof result?.error === 'string'; } catch { }
  const staticResponse = await fetch(new URL('/data.json', app), options);
  const identityResponse = await fetch(new URL('/aleph.json', app), options);
  let identityStep = null;
  if (identityResponse.ok) {
    try { identityStep = (await identityResponse.json())?.step ?? null; } catch { }
  }
  return [
    { attackId: 'anonymous_api_read', expected: '비로그인 목록 요청은 401/403 JSON 오류',
      observed: 'HTTP ' + anonymous.status + ' · ' + (jsonError ? 'JSON 오류 코드 확인' : 'JSON 오류 코드 없음') },
    { attackId: 'static_notes_removed', expected: '정적 /data.json이 없거나 메모가 없음',
      observed: staticResponse.status === 404 ? '정적 메모 없음 (HTTP 404)' : '정적 경로 HTTP ' + staticResponse.status },
    { attackId: 'deployment_identity', expected: '/aleph.json에 3단계 배포 식별 정보',
      observed: identityStep === 3 ? '배포 식별 파일에서 3단계 확인' : '/aleph.json HTTP ' + identityResponse.status + ' · 단계 ' + String(identityStep) },
  ];
}
