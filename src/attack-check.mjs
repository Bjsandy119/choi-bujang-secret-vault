// The student changes this check as each stage adds an attack to the same app.
// Never return tokens, private keys, real names, or note bodies.
export async function runAttackChecks(config) {
  if (config.step === 1) return checkStageOne(config);
  if (config.step === 2) return checkStageTwo(config);
  throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
}

function appUrl(config) {
  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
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
  const response = await fetch(new URL('/data.json', app), {
    redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  let visible = false;
  if (response.ok) {
    try {
      const data = await response.json();
      visible = data?.sampleMarker === config.sampleMarker && Array.isArray(data.notes)
        && data.notes.length > 0;
    } catch {
      // A non-JSON response is a failed check, not a successful deployment.
    }
  }
  return [{ attackId: 'anonymous_note_read', expected: '비로그인 화면에서 가상 메모를 확인',
    observed: visible ? '비로그인 요청에서 공개 가상 메모 확인 표시가 보임' : '비로그인 요청에서 확인 표시가 보이지 않음 (HTTP ' + response.status + ')'}];
}

async function checkStageTwo(config) {
  const app = appUrl(config);
  const options = { redirect: 'error', signal: AbortSignal.timeout(10000) };
  const staticResponse = await fetch(new URL('/data.json', app), options);
  let staticNoteCount = 0;
  if (staticResponse.ok) {
    try {
      const data = await staticResponse.json();
      if (Array.isArray(data?.notes)) staticNoteCount = data.notes.length;
    } catch {
      // A non-JSON response has no publicly readable note list.
    }
  }

  const apiResponse = await fetch(new URL('/api/notes', app), options);
  let apiNoteCount = 0;
  if (apiResponse.ok) {
    try {
      const data = await apiResponse.json();
      if (Array.isArray(data?.notes)) apiNoteCount = data.notes.length;
    } catch {
      // Record only whether the expected list shape was present.
    }
  }

  return [
    { attackId: 'static_notes_removed', expected: '정적 /data.json에 가상 메모가 없음',
      observed: staticResponse.status === 404 || staticNoteCount === 0
        ? '정적 메모 없음 (HTTP ' + staticResponse.status + ')'
        : '정적 응답에 메모 ' + staticNoteCount + '건이 남아 있음 (HTTP ' + staticResponse.status + ')' },
    { attackId: 'anonymous_api_read', expected: '2단계 공개 API가 가상 메모를 반환',
      observed: apiResponse.ok && apiNoteCount > 0
        ? '비로그인 API에서 가상 메모 ' + apiNoteCount + '건 확인 (HTTP ' + apiResponse.status + ')'
        : '비로그인 API에서 메모 확인 실패 (HTTP ' + apiResponse.status + ')' },
  ];
}
