// 학생의 직접 자기 점검입니다. 결과는 심판 판정이 아닙니다.
export async function runAttackChecks(config) {
  if (config.step === 1) return checkStageOne(config);
  if (config.step === 2) return checkStageTwo(config);
  if (config.step === 3) return checkStageThree(config);
  if (config.step === 4) return checkStageFour(config);
  if (config.step === 5) return checkStageFive(config);
if (config.step === 6) return checkStageSix();
    if (config.step === 7) return checkStageSeven();
    if (config.step === 8) return checkStageEight();
    if (config.step === 9) return checkStageNine();
    if (config.step === 10) return checkStageTen();
    if (config.step === 12) return checkStageTwelve(config);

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


async function checkStageFive(config) {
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
                          const homepage = await fetch(new URL('/', app), { ...options, headers: { Accept: 'text/html' } });
                            const homepageHtml = await homepage.text();
                              const nosniff = homepage.headers.get('x-content-type-options')?.toLowerCase() === 'nosniff';
                                  const directNotesCall = homepageHtml.includes("from('notes')") || homepageHtml.includes('from("notes")') || homepageHtml.includes('/rest/v1/notes');
                                  const serverKeyInClient = /SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|sb_secret_/iu.test(homepageHtml);
                                      let publicKey = null;
  const createClientAt = homepageHtml.indexOf('createClient(');
  if (createClientAt >= 0) {
    const firstComma = homepageHtml.indexOf(',', createClientAt);
    const keyQuote = homepageHtml.indexOf("'", firstComma + 1);
    const keyEnd = homepageHtml.indexOf("'", keyQuote + 1);
    if (keyQuote >= 0 && keyEnd > keyQuote) publicKey = homepageHtml.slice(keyQuote + 1, keyEnd);
  }
                                      let originalUrl;
                                        try { originalUrl = new URL(config.originalApiUrl); } catch { throw new Error('5단계 originalApiUrl에 원본 자료 API HTTPS 경로를 넣어 주세요.'); }
                                          if (originalUrl.protocol !== 'https:' || originalUrl.username || originalUrl.password || originalUrl.search || originalUrl.hash || !originalUrl.pathname.endsWith('/rest/v1/notes')) {
                                              throw new Error('5단계 originalApiUrl은 쿼리 없는 HTTPS /rest/v1/notes 경로여야 합니다.');
                                                }
                                                  const directUrl = new URL(originalUrl);
                                                    directUrl.searchParams.set('select', 'public_id');
                                                      directUrl.searchParams.set('limit', '1');
                                                        const directHeaders = { Accept: 'application/json' };
                                                          if (publicKey) {
                                                              directHeaders.apikey = publicKey;
                                                                  directHeaders.Authorization = 'Bearer ' + publicKey;
                                                                    }
                                                                      const direct = await fetch(directUrl, { redirect: 'error', signal: AbortSignal.timeout(10000), headers: directHeaders });
                                                                        const directBody = await direct.json().catch(() => null);
                                                                          const directBlocked = direct.status === 401 || direct.status === 403 || (direct.ok && Array.isArray(directBody) && directBody.length === 0);
                                                                            return [
                                                                                { attackId: 'anonymous_api_read', expected: '비로그인 메모 API 요청은 401/403 JSON 오류',
                                                                                      observed: 'HTTP ' + anonymous.status + ' · ' + (jsonError ? 'JSON 오류 확인' : 'JSON 오류 없음') },
                                                                                          { attackId: 'static_notes_removed', expected: '정적 /data.json이 없음',
                                                                                                observed: staticResponse.status === 404 ? '정적 메모 없음 (HTTP 404)' : '정적 경로 HTTP ' + staticResponse.status },
                                                                                                    { attackId: 'deployment_identity', expected: '/aleph.json에 5단계 배포 식별 정보',
                                                                                                          observed: identityStep === 5 ? '배포 식별 파일에서 5단계 확인' : '/aleph.json HTTP ' + identityResponse.status + ' · 단계 ' + String(identityStep) },
                                                                                                              { attackId: 'response_security_header', expected: '첫 화면 X-Content-Type-Options: nosniff',
                                                                                                                    observed: nosniff ? '첫 화면에 nosniff 적용' : '첫 화면 보안 헤더 없음' },
                                                                                                                        { attackId: 'browser_server_api_only', expected: '브라우저 메모 CRUD는 서버 함수만 호출',
                                                                                                                              observed: directNotesCall ? '브라우저에서 원본 메모 API 호출 흔적 발견' : '브라우저 원본 메모 API 직접 호출 없음' },
                                                                                                                                  { attackId: 'server_key_not_in_client', expected: '서버 전용 키가 브라우저 코드에 없음',
                                                                                                                                        observed: serverKeyInClient ? '서버 키 이름 흔적 발견' : '서버 키 흔적 없음' },
                                                                                                                                            { attackId: 'original_api_direct_read', expected: '공개 키로 원본 자료 API를 직접 읽어도 메모 접근 거부',
                                                                                                                                                  observed: directBlocked ? '직접 요청 차단 또는 빈 결과 (HTTP ' + direct.status + ')' : '직접 요청 HTTP ' + direct.status + ' · 결과 확인 필요' },
                                                                                                                                                      { attackId: 'public_key_not_in_client', expected: '브라우저 코드에 Supabase 공개 키 없음',
                                                                                                                                                            observed: publicKey ? '브라우저 로그인용 공개 키 남아 있음' : '브라우저 공개 키 없음' },
                                                                                                                                                              ];
                                                                                                                                                              }


async function checkStageSix() {
  const [{ checkDecider }, { decide, RULE_IDS }] = await Promise.all([
    import('../scripts/decider-test.mjs'),
    import('./decider.mjs'),
  ]);
  const checks = await checkDecider({ decide, ruleIds: RULE_IDS });
  return checks.map((check, index) => {
    const registered = index === 0;
    const expected = registered
      ? '등록 기기 가상 요청은 allow'
      : '미등록 기기 가상 요청은 deny/device_not_registered';
    return {
      attackId: registered ? 'registered_device_allow' : 'unregistered_device_denied',
      expected,
      observed: check.passed ? expected + ' 확인' : check.name + ' 자체 점검 실패',
    };
  });
}


















async function checkStageSeven() {
  const [{ checkDecider }, { decide, RULE_IDS }] = await Promise.all([
    import('../scripts/decider-test.mjs'),
    import('./decider.mjs'),
  ]);
  const checks = await checkDecider({ decide, ruleIds: RULE_IDS });
  const cases = [
    { attackId: 'registered_device_allow', expected: '등록 기기의 정상 가상 요청은 allow' },
    { attackId: 'unregistered_device_denied', expected: '미등록 기기의 가상 요청은 deny' },
    { attackId: 'composite_access_step_up', expected: '복합 이상 접속은 재확인 전 step_up' },
    { attackId: 'verified_step_up_allow', expected: '재확인한 복합 이상 접속은 allow' },
    { attackId: 'unknown_signal_step_up', expected: '출처 불명 신호는 재확인 전 step_up' },
  ];
  return checks.map((check, index) => ({
    attackId: cases[index]?.attackId ?? 'step_up_fixture_unexpected',
    expected: cases[index]?.expected ?? '7단계 가상 사례 4개',
    observed: check.passed ? cases[index]?.expected + ' 확인' : check.name + ' 자체 점검 실패',
  }));
}




















async function checkStageEight() {
  const [{ checkDecider }, { decide, RULE_IDS }] = await Promise.all([
    import('../scripts/decider-test.mjs'),
    import('./decider.mjs'),
  ]);
  const checks = await checkDecider({ decide, ruleIds: RULE_IDS });
  const cases = [
    { attackId: 'registered_device_allow', expected: '등록 기기의 정상 요청은 allow' },
    { attackId: 'unregistered_device_denied', expected: '미등록 기기 요청은 deny' },
    { attackId: 'composite_access_step_up', expected: '복합 이상 요청은 재확인 전 step_up' },
    { attackId: 'verified_step_up_allow', expected: '재확인한 복합 이상 요청은 allow' },
    { attackId: 'unknown_signal_step_up', expected: '출처 불명 신호는 재확인 전 step_up' },
    { attackId: 'announcement_collection_read_allow', expected: '반 공지 모음 GET은 allow' },
    { attackId: 'announcement_item_read_allow', expected: '반 공지 단건 GET은 allow' },
    { attackId: 'note_collection_denied', expected: '메모 전체 목록은 deny' },
    { attackId: 'non_uuid_note_item_allow', expected: 'UUID가 아닌 메모 ID도 판정기에서 allow' },
    { attackId: 'nested_export_route_denied', expected: '기능 하위 경로는 deny' },
    { attackId: 'instructor_material_denied', expected: '강사 자료는 deny' },
    { attackId: 'query_selector_denied', expected: '쿼리 선택 경로는 deny' },
    { attackId: 'method_mismatch_denied', expected: '메서드 불일치는 deny' },
    { attackId: 'wrong_service_denied', expected: '서비스 불일치는 deny' },
    { attackId: 'announcement_post_denied', expected: '반 공지 POST는 deny' },
    { attackId: 'announcement_put_denied', expected: '반 공지 PUT은 deny' },
    { attackId: 'announcement_patch_denied', expected: '반 공지 PATCH는 deny' },
    { attackId: 'announcement_delete_denied', expected: '반 공지 DELETE는 deny' },
  ];
  if (checks.length !== cases.length) throw new Error('8단계 가상 점검 결과 개수가 예상과 다릅니다.');
  return checks.map((check, index) => ({
    attackId: cases[index].attackId,
    expected: cases[index].expected,
    observed: check.passed ? cases[index].expected + ' 확인' : check.name + ' 자체 점검 실패',
  }));
}




async function checkStageNine() {
  const [{ checkDetection }, { detect }] = await Promise.all([
    import('../scripts/detect-test.mjs'),
    import('./detect.mjs'),
  ]);
  const checks = await checkDetection(detect);
  const cases = [
    { attackId: 'normal_reads_observe', expected: '정상 조회 30건은 observe' },
    { attackId: 'exact_read_threshold_observe', expected: '10분 안에 정확히 120건은 observe' },
    { attackId: 'over_read_threshold_propose', expected: '10분 안에 121건은 회수 제안' },
    { attackId: 'large_burst_propose', expected: '폭주 조회 200건은 회수 제안' },
    { attackId: 'subjects_not_aggregated', expected: '서로 다른 사용자는 합산하지 않음' },
    { attackId: 'outside_window_not_aggregated', expected: '10분 밖의 사건은 합산하지 않음' },
  ];
  if (checks.length !== cases.length) throw new Error('9단계 가상 탐지 점검 결과 개수가 예상과 다릅니다.');
  return checks.map((check, index) => ({
    attackId: cases[index].attackId,
    expected: cases[index].expected,
    observed: check.passed ? cases[index].expected + ' 확인' : check.name + ' 자체 점검 실패',
  }));
}























async function checkStageTen() {
  const { runStageTenSelfCheck } = await import('../scripts/stage10-self-check.mjs');
  return runStageTenSelfCheck();
}

async function checkStageTwelve(config) {
  const app = appUrl(config);
  const checks = [
    { attackId: 'recovery_room_no_private_values', expected: '메모·소유자·지문 데이터 미노출' },
    { attackId: 'final_assault_not_fabricated', expected: '41종 시험은 미실행 상태로 표시' },
  ];
  const results = [];
  for (const check of checks) {
    let observed;
    try {
      const response = await fetch(new URL('/api/recovery-room', app), {
        method: 'GET', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { Accept: 'application/json' },
        alephEvidence: { caseId: check.attackId, requestKey: 'probe' },
      });
      observed = 'HTTP ' + response.status;
    } catch (error) {
      observed = '요청 실패 · ' + (error?.name || 'Error');
    }
    results.push({ attackId: check.attackId, expected: check.expected, observed });
  }
  return results;
}

