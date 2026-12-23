// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.

// 13단계: 로그인 사용자·현재 기기·세션 표시 (renderIdentity)
const DEVICE_STATUS = Object.freeze({
  compliant: '보안 기준 충족',
  noncompliant: '보안 기준 미충족',
  unknown: '확인 불가',
});
const SESSION_STATUS = Object.freeze({
  active: '활성',
  expired: '만료',
  revoked: '철회됨',
  unknown: '확인 불가',
});
const MODE_TEXT = Object.freeze({
  demo: '예제 자료',
  disconnected: '연결 없음',
  unknown: '확인 불가',
});

function textNode(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.textContent = String(text);
  return n;
}

// 알 수 없는 상태값은 정상으로 보이지 않게 「확인 불가」로 처리합니다.
function deviceStatusText(status) {
  return Object.hasOwn(DEVICE_STATUS, status) ? DEVICE_STATUS[status] : DEVICE_STATUS.unknown;
}
function sessionStatusText(status) {
  return Object.hasOwn(SESSION_STATUS, status) ? SESSION_STATUS[status] : SESSION_STATUS.unknown;
}
function isOkStatus(kind, status) {
  return kind === 'device' ? status === 'compliant' : status === 'active';
}

function modeBadge(mode) {
  if (mode === 'demo' || mode === 'disconnected' || mode === 'unknown') return textNode('p', 'tag tag-demo', MODE_TEXT[mode]);
  return null;
}

function stateLine(kind, label, text, ok) {
  const row = textNode('div', `identity-row identity-${kind}`, '');
  row.append(textNode('strong', null, `${label}: `), textNode('span', ok ? 'state-ok' : 'state-warn', text));
  // 색이 아니라 글자로도 구분합니다.
  if (!ok) row.append(textNode('span', 'identity-warn-label', ' (주의)'));
  return row;
}

function listSummary(label, res, describe) {
  const row = textNode('div', 'identity-row identity-list', '');
  row.append(textNode('strong', null, `${label}: `));
  if (res?.status === 'loading') { row.append(textNode('span', null, '불러오는 중')); return row; }
  if (res?.status === 'error') { row.append(textNode('span', 'state-warn', `연결 실패: ${res.error?.message ?? '확인 불가'}`)); return row; }
  if (res?.status !== 'ok' || !Array.isArray(res.data)) { row.append(textNode('span', 'state-warn', '확인 불가')); return row; }
  if (res.data.length === 0) { row.append(textNode('span', null, '없음')); return row; }
  const ul = document.createElement('ul');
  for (const item of res.data) ul.append(textNode('li', null, describe(item)));
  row.append(ul);
  return row;
}

// 14단계: 업무 앱 접속 판정 표시 (renderDecision)
const DECISION_TEXT = Object.freeze({
  allow: '허용',
  deny: '거부',
  challenge: '추가 확인 필요',
  unknown: '확인 불가',
});

function decisionView(input) {
  const { status, mode, data, error, appId } = input ?? {};
  const box = document.createElement('div');
  box.className = 'decision-view';
  const badge = modeBadge(mode);
  if (badge) box.append(badge);

  if (status === 'idle' || !status) {
    box.append(textNode('p', 'state state-empty', '앱을 골라 접속을 요청하세요'));
    return box;
  }
  if (status === 'loading') {
    box.append(textNode('p', 'state state-loading', `판정 확인 중${appId ? ` (앱: ${appId})` : ''}`));
    return box;
  }
  if (status === 'error') {
    // 요청 실패는 서버의 거부 판정이 아닙니다.
    box.append(textNode('p', 'state state-error', `요청 실패: ${error?.message ?? '확인 불가'}`));
    box.append(textNode('p', 'muted', '요청이 실패한 것이며 거부(deny) 판정이 아닙니다. 접속이 허용되었다는 뜻도 아닙니다.'));
    return box;
  }
  if (status !== 'ok' || !data || typeof data !== 'object') {
    box.append(textNode('p', 'state state-error', '확인 불가(unknown): 판정 응답 형식을 확인할 수 없습니다. 허용되지 않음으로 취급합니다.'));
    return box;
  }

  const raw = data.decision;
  const known = typeof raw === 'string' && Object.hasOwn(DECISION_TEXT, raw) && raw !== 'unknown';
  const label = known ? `${DECISION_TEXT[raw]}(${raw})` : '확인 불가(unknown)';
  const row = textNode('p', `state state-decision decision-${known ? raw : 'unknown'}`, `접속 판정: ${label}`);
  box.append(row);
  if (!known) {
    box.append(textNode('p', 'muted', `서버가 알 수 없는 판정 값을 돌려주었습니다. 허용되지 않음으로 취급합니다.${typeof raw === 'string' && raw !== 'unknown' ? ` (받은 값: ${raw})` : ''}`));
  }
  if (known && raw === 'challenge') {
    box.append(textNode('p', 'muted', '추가 확인이 필요합니다. 이 앱이 확인 절차를 대신 수행하지 않습니다.'));
  }
  if (known && raw === 'allow') {
    box.append(textNode('p', 'muted', '정책상 접근이 허용된 판정입니다. 실제 앱 접속 성공을 보장하지 않습니다.'));
  }
  box.append(textNode('p', 'decision-app', `앱: ${data.appId ?? appId ?? '확인 불가'}`));
  box.append(textNode('p', 'decision-reason', `이유: ${typeof data.reason === 'string' && data.reason ? data.reason : '이유 없음'}`));
  box.append(textNode('p', 'decision-time', `확인 시각: ${typeof data.checkedAt === 'string' && data.checkedAt ? data.checkedAt : '시각 없음'}`));
  return box;
}
// 15단계: 접속 기록과 XDR 경보 표시 (renderEvents)
const KIND_TEXT = Object.freeze({ access: '접속', xdr: 'XDR 경보' });
const ACCESS_TEXT = Object.freeze({ allowed: '접속 허용됨', denied: '접속 거부됨', unknown: '확인 불가' });

function kindText(kind) { return Object.hasOwn(KIND_TEXT, kind) ? KIND_TEXT[kind] : `확인 불가(${String(kind)})`; }
function accessText(v) { return Object.hasOwn(ACCESS_TEXT, v) ? `${ACCESS_TEXT[v]}(${v})` : '확인 불가(unknown)'; }
function deviceText(v) { return `${deviceStatusText(v)}(${Object.hasOwn(DEVICE_STATUS, v) ? v : 'unknown'})`; }
function sessionText(v) { return `${sessionStatusText(v)}(${Object.hasOwn(SESSION_STATUS, v) ? v : 'unknown'})`; }
function atMs(e) { const m = Date.parse(e?.at); return Number.isFinite(m) ? m : -Infinity; }
function atText(e) {
  const m = Date.parse(e?.at);
  if (!Number.isFinite(m)) return `시각 확인 불가(${String(e?.at ?? '없음')})`;
  return `${new Date(m).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} (한국 시각) · ${e.at}`;
}
function appText(e) { return e?.appId ? e.appId : '앱을 확인할 수 없음'; }

function labeledSelect(label, name, options) {
  const wrap = textNode('label', 'events-filter', '');
  const id = `student-events-filter-${name}`;
  wrap.append(textNode('span', null, `${label} `));
  const sel = document.createElement('select');
  sel.id = id;
  sel.setAttribute('aria-label', label);
  for (const [value, text] of options) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    sel.append(o);
  }
  wrap.append(sel);
  return { wrap, sel };
}

function eventsView(input) {
  const { status, mode, data, error } = input ?? {};
  const box = document.createElement('div');
  box.className = 'events-view';
  const badge = modeBadge(mode);
  if (badge) box.append(badge);

  if (status === 'loading') { box.append(textNode('p', 'state state-loading', '기록을 불러오는 중')); return box; }
  if (status === 'error') {
    box.append(textNode('p', 'state state-error', `기록을 불러오지 못했습니다: ${error?.message ?? '확인 불가'}`));
    return box; // 이전 목록과 상세는 남기지 않습니다. 빈 목록과도 다른 문구입니다.
  }
  if (status !== 'ok' || !Array.isArray(data)) {
    box.append(textNode('p', 'state state-error', '확인 불가: 기록 응답 형식을 확인할 수 없습니다. 이전 목록은 지웠습니다.'));
    return box;
  }
  if (data.length === 0) { box.append(textNode('p', 'state state-empty', '표시할 기록이 없습니다')); return box; }

  const events = data.filter(e => e && typeof e === 'object').slice().sort((a, b) => atMs(b) - atMs(a));
  const kinds = [...new Set(events.map(e => String(e.kind)))];
  const apps = [...new Set(events.map(e => e.appId).filter(Boolean).map(String))];
  const accesses = [...new Set(events.map(e => String(e.state?.access ?? 'unknown')))];

  const filters = textNode('div', 'events-filters', '');
  const fKind = labeledSelect('기록 종류', 'kind', [['all', '전체'], ...kinds.map(k => [k, `${kindText(k)}(${k})`])]);
  const fApp = labeledSelect('업무 앱', 'app', [['all', '전체'], ...apps.map(a => [a, a])]);
  const fAcc = labeledSelect('접속 상태', 'access', [['all', '전체'], ...accesses.map(a => [a, accessText(a)])]);
  filters.append(fKind.wrap, fApp.wrap, fAcc.wrap);
  box.append(filters);

  const count = textNode('p', 'events-count', '');
  const list = document.createElement('ul');
  list.className = 'events-list';
  const detail = textNode('div', 'events-detail-area', '');
  box.append(count, list, detail);
  let openId = null;

  function renderDetail() {
    detail.textContent = '';
    const e = events.find(x => x.id === openId);
    if (!e) return;
    const d = textNode('section', 'events-detail', '');
    d.setAttribute('data-student-event-detail', String(e.id));
    d.append(textNode('h4', null, `사건 ${e.id} 상세`));
    d.append(textNode('p', null, `사건 ID: ${e.id}`));
    d.append(textNode('p', null, `앱: ${appText(e)}${e.appId ? '' : ' (appId 없음)'}`));
    d.append(textNode('p', null, `종류: ${kindText(e.kind)}(${e.kind})`));
    d.append(textNode('p', null, `시각: ${atText(e)}`));
    d.append(textNode('p', null, `요약: ${e.summary ?? ''}`));
    const ev = Array.isArray(e.evidence) ? e.evidence : [];
    d.append(textNode('h5', null, '근거'));
    if (!ev.length) d.append(textNode('p', 'muted', '근거 없음'));
    else { const ul = document.createElement('ul'); for (const x of ev) ul.append(textNode('li', null, `${x?.id ?? '-'}: ${x?.text ?? ''}`)); d.append(ul); }
    const ru = Array.isArray(e.rules) ? e.rules : [];
    d.append(textNode('h5', null, '규칙'));
    if (!ru.length) d.append(textNode('p', 'muted', '규칙 없음'));
    else { const ul = document.createElement('ul'); for (const x of ru) ul.append(textNode('li', null, `${x?.id ?? '-'}: ${x?.text ?? ''}`)); d.append(ul); }
    d.append(textNode('h5', null, '상태'));
    d.append(textNode('p', null, `접속(access): ${accessText(e.state?.access)}`));
    d.append(textNode('p', null, `세션(session): ${sessionText(e.state?.session)}`));
    d.append(textNode('p', null, `기기(device): ${deviceText(e.state?.device)}`));
    const actions = Array.isArray(e.supportedActions) ? e.supportedActions : [];
    for (const act of actions) {
      const name = typeof act === 'string' ? act : String(act?.id ?? act?.name ?? act?.action ?? '조치');
      const b = document.createElement('button');
      b.type = 'button';
      b.disabled = true;
      b.textContent = `${name} 미지원`;
      b.setAttribute('aria-label', `${name} 미지원`);
      d.append(b, textNode('p', 'muted', `${name}: 아직 지원하지 않는 조치입니다. 조치 실행 연결은 준비 중이며 어떤 요청도 보내지 않습니다.`));
    }    detail.append(d);
  }

  function renderList() {
    list.textContent = '';
    const k = fKind.sel.value, a = fApp.sel.value, s = fAcc.sel.value;
    const shown = events.filter(e => (k === 'all' || String(e.kind) === k) && (a === 'all' || String(e.appId) === a) && (s === 'all' || String(e.state?.access ?? 'unknown') === s));
    count.textContent = `기록 ${shown.length}건 표시 (받은 기록 ${events.length}건)`;
    if (!shown.length) {
      list.append(textNode('li', 'state state-empty', '선택한 조건에 맞는 기록이 없습니다'));
    }
    for (const e of shown) {
      const li = textNode('li', 'events-row', '');
      li.setAttribute('data-student-event-id', String(e.id));
      li.append(textNode('span', 'events-row-text', `${e.id} · ${atText(e)} · ${kindText(e.kind)} · 앱 ${appText(e)} · ${e.summary ?? ''}`));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '상세';
      btn.setAttribute('aria-label', `${e.id} 상세`);
      btn.addEventListener('click', () => { openId = e.id; renderDetail(); });
      li.append(' ', btn);
      list.append(li);
    }
    // 필터로 가려진 기록의 상세는 남기지 않습니다.
    if (openId !== null && !shown.some(e => e.id === openId)) { openId = null; renderDetail(); }
  }

  for (const s of [fKind.sel, fApp.sel, fAcc.sel]) s.addEventListener('change', renderList);
  renderList();
  return box;
}
// 16단계: 알림·기기·세션·점검 상태 표시 (renderStatus)
function isTimeout(err) { return /timeout|timed.?out|시간 ?초과/i.test(`${err?.code ?? ''} ${err?.message ?? ''}`); }
const RETRY_HINT = '다시 시도는 위쪽 다시 불러오기 버튼을 직접 누르세요. 자동으로 다시 요청하지 않습니다.';
const safeCode = v => (typeof v === 'string' && /^[A-Za-z0-9_.:-]{1,64}$/.test(v)) ? v : '확인 불가';

function resourceBlock(title, res, emptyText, describe, note) {
  const sec = textNode('section', 'status-block', '');
  sec.append(textNode('h4', null, title));
  if (note) sec.append(textNode('p', 'muted', note));
  if (!res || res.status === 'loading') { sec.append(textNode('p', 'state state-loading', `${title} 불러오는 중`)); return sec; }
  if (res.status === 'error') {
    const why = isTimeout(res.error) ? `${title}을(를) 불러오지 못했습니다: 시간 초과` : `${title}을(를) 불러오지 못했습니다`;
    sec.append(textNode('p', 'state state-error', `${why} (${res.error?.message ?? '확인 불가'})`));
    sec.append(textNode('p', 'muted', RETRY_HINT));
    return sec;
  }
  if (res.status !== 'ok' || !Array.isArray(res.data)) { sec.append(textNode('p', 'state state-error', `확인 불가: ${title} 응답 형식을 확인할 수 없습니다. ${RETRY_HINT}`)); return sec; }
  if (!res.data.length) { sec.append(textNode('p', 'state state-empty', emptyText)); return sec; }
  const ul = document.createElement('ul');
  for (const x of res.data) ul.append(textNode('li', null, describe(x)));
  sec.append(ul);
  return sec;
}

function diagnosticsLines(diag) {
  if (!diag || diag.status === 'loading') return { kind: 'loading', text: '점검 결과 불러오는 중' };
  if (diag.status === 'error') return { kind: 'error', text: `점검 결과를 불러오지 못했습니다${isTimeout(diag.error) ? ': 시간 초과' : ''} (${diag.error?.message ?? '확인 불가'}). ${RETRY_HINT}` };
  const d = diag.status === 'ok' ? diag.data : null;
  if (!d || typeof d !== 'object') return { kind: 'error', text: '확인 불가: 점검 결과 형식을 확인할 수 없습니다.' };
  const str = v => (typeof v === 'string' || typeof v === 'number') ? String(v) : '확인 불가';
  // 허용 목록의 값만 꺼냅니다. 키·토큰 같은 다른 필드는 읽지 않습니다.
  const lines = [
    `requestId: ${str(d.requestId)}`,
    `component: ${str(d.component)}`,
    `version: ${str(d.version)}`,
    `checkedAt: ${str(d.checkedAt)}`,
    `engine.mode: ${str(d.engine?.mode)}`,
    `engine.code: ${str(d.engine?.code)}`,
  ];
  return { kind: 'ok', lines };
}

function statusView(input) {
  const { devices, sessions, notifications, diagnostics, mode } = input ?? {};
  const box = document.createElement('div');
  box.className = 'status-view';
  const badge = modeBadge(mode);
  if (badge) box.append(badge);

  box.append(resourceBlock('등록 기기', devices, '등록된 기기가 없습니다',
    x => `${x?.label || x?.id || '이름 없음'} · ${deviceStatusText(x?.status)}(${Object.hasOwn(DEVICE_STATUS, x?.status) ? x.status : 'unknown'})`,
    '내 이름으로 등록되고 회수되지 않은 기기 최대 100개입니다.'));
  box.append(resourceBlock('현재 세션', sessions, '현재 연결이 없습니다',
    x => `${x?.id ?? '-'} · ${sessionStatusText(x?.status)}(${Object.hasOwn(SESSION_STATUS, x?.status) ? x.status : 'unknown'})`,
    '지금 검증된 연결 하나만 표시합니다. 지난 세션 목록이 아닙니다.'));

  const nsec = textNode('section', 'status-block', '');
  nsec.append(textNode('h4', null, '알림'));
  const list = Array.isArray(notifications) ? notifications : null;
  if (!list) nsec.append(textNode('p', 'state state-error', '확인 불가: 알림 목록 형식을 확인할 수 없습니다.'));
  else if (!list.length) nsec.append(textNode('p', 'state state-empty', '주의할 알림이 없습니다'));
  else {
    const ul = document.createElement('ul');
    for (const n of list) ul.append(textNode('li', null, `[${n?.resource ?? '자료 확인 불가'}] ${safeCode(n?.code)} · ${n?.message ?? ''}`));
    nsec.append(ul);
  }
  box.append(nsec);

  const dsec = textNode('section', 'status-block', '');
  dsec.append(textNode('h4', null, '연결 점검'));
  const dl = diagnosticsLines(diagnostics);
  if (dl.kind === 'ok') {
    const ul = document.createElement('ul');
    for (const line of dl.lines) ul.append(textNode('li', null, line));
    dsec.append(ul);
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = '도움정보 복사';
    copyBtn.setAttribute('aria-label', '도움정보 복사');
    const msg = textNode('p', 'muted', '이 정보는 도움 요청에 쓰도록 복사하는 것입니다. 버튼을 누를 때만 복사하며 비밀값은 들어 있지 않습니다.');
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(dl.lines.join('\n'));
        msg.textContent = '도움정보를 복사했습니다. 도움 요청에만 붙여 넣으세요.';
      } catch {
        msg.textContent = '복사하지 못했습니다. 위 값을 직접 선택해 복사하세요.';
      }
    });
    dsec.append(copyBtn, msg);
  } else {
    dsec.append(textNode('p', `state state-${dl.kind === 'loading' ? 'loading' : 'error'}`, dl.text));
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = '도움정보 복사';
    copyBtn.setAttribute('aria-label', '도움정보 복사');
    copyBtn.disabled = true;
    dsec.append(copyBtn, textNode('p', 'muted', '점검 결과가 확인된 뒤에 도움 요청용으로 복사할 수 있습니다.'));
  }
  box.append(dsec);
  return box;
}
// 17단계: AI 연결 점검 표시 (renderAiConnection)와 사건 설명 기초 (renderExplanation)
// 열쇠·원문 오류는 읽지도 쓰지도 않습니다. 안전한 code(허용 문자만)와 제공 message만 글자로 보여 줍니다.
const AI_ERROR_GROUPS = [
  { re: /^ON_AI_(PROVISIONING_PENDING|LOGIN_REQUIRED)$|^AI_REQUEST_UNVERIFIED$|^SUBJECT_SCOPE_UNVERIFIED$/, title: '권한 준비 중 또는 확인 불가', hint: '담당자에게 계정 연결과 앱 권한 확인을 요청하세요. 학생의 잘못이 아닐 수 있습니다. 연결이 완료된 것으로 보지 않습니다.' },
  { re: /^ON_AI_LOGIN_(EXPIRED|REJECTED)$|^WB_CLCO_AUTH_REQUIRED$|^ON_AI_AUTHORIZATION_CHANGED$/, title: '인증 실패', hint: '계정 연결을 다시 확인하고, 계속되면 담당자에게 확인을 요청하세요.' },
  { re: /^WB_CLCO_ACCESS_BLOCKED$/, title: '접근 제한', hint: '이용이 제한된 상태입니다. 담당자에게 확인을 요청하세요.' },
  { re: /^WB_CLCO_(COHORT_BUDGET_EXHAUSTED|LIMIT_REACHED)$/, title: '반 사용량 또는 이용 한도', hint: '담당자에게 확인을 요청하세요.' },
  { re: /^WB_CLCO_SESSION_CLOSED$/, title: '이용 시간 아님', hint: '지금은 AI 이용 시간이 아닙니다. 이용 시간을 확인하세요.' },
  { re: /RATE_LIMITED|TIMEOUT|NETWORK|UNAVAILABLE/, title: '요청 제한 · 시간 초과 · 네트워크', hint: '잠시 뒤 사용자가 버튼을 직접 눌러 다시 점검하세요. 자동으로 다시 점검하지 않습니다.' },
  { re: /CANCEL/, title: '취소됨', hint: '요청을 취소했습니다. 이전 결과는 현재 결과가 아닙니다.' },
  { re: /^ON_AI_MODEL_LIST_EMPTY$|^MODEL_NOT_CONFIGURED$/, title: '쓸 수 있는 모델 없음', hint: '담당자에게 모델 허용 설정 확인을 요청하세요.' },
];
function aiErrorGroup(code) {
  return AI_ERROR_GROUPS.find(g => g.re.test(String(code))) ?? { title: '확인 불가', hint: '연결 또는 응답을 확인할 수 없습니다. 담당자에게 확인을 요청하세요.' };
}

function aiConnectionView(input) {
  const { status, mode, data, error, checkedAt } = input ?? {};
  // 매번 새 요소를 만들어 이전 점검 결과와 오류 안내를 남기지 않습니다.
  const box = document.createElement('div');
  box.className = 'ai-connection-view';
  const badge = modeBadge(mode);
  if (badge) box.append(badge);

  if (!status || status === 'idle') {
    box.append(textNode('p', 'state state-empty', 'AI 연결 점검 전'));
    box.append(textNode('p', 'muted', '다시 점검은 사용자가 버튼을 직접 눌러야 시작합니다. 자동으로 점검하지 않습니다.'));
    return box;
  }
  if (status === 'loading') {
    box.append(textNode('p', 'state state-loading', 'AI 연결 점검 중'));
    return box;
  }
  if (status === 'error') {
    const code = safeCode(error?.code);
    const g = aiErrorGroup(code);
    box.append(textNode('p', 'state state-error', `AI 연결 점검 실패 · ${g.title}`));
    box.append(textNode('p', null, `오류 코드: ${code}`));
    box.append(textNode('p', null, `안내: ${error?.message ?? '확인 불가'}`));
    box.append(textNode('p', 'muted', g.hint));
    box.append(textNode('p', 'muted', '사건 설명은 아직 실행하지 않았습니다. 기존 접속 기록은 그대로입니다.'));
    return box;
  }
  if (status !== 'ok' || !data || typeof data !== 'object') {
    box.append(textNode('p', 'state state-error', '확인 불가: 점검 결과 형식을 확인할 수 없습니다. 연결 완료로 보지 않습니다.'));
    return box;
  }
  const verified = data.audienceAuthorization === 'verified';
  const test = data.audienceAuthorization === 'test';
  const auth = verified ? '앱 권한 확인 후 점검(verified)' : test ? '시험 연결 점검(test)' : '확인 불가(권한 구분 없음)';
  box.append(textNode('p', `state ${verified ? 'state-ok' : 'state-empty'}`, `AI 연결 점검 결과: ${auth}`));
  box.append(textNode('p', null, `쓸 수 있는 모델 수: ${Number.isSafeInteger(data.modelCount) ? data.modelCount : '확인 불가'}`));
  box.append(textNode('p', null, `점검 시각: ${typeof checkedAt === 'string' && checkedAt ? checkedAt : '시각 없음'}`));
  box.append(textNode('p', 'muted', test
    ? '시험 연결만 확인했습니다. 앱 권한이 확인된 연결이 아닙니다.'
    : '그 시각 기준의 앱 권한 확인과 모델 응답입니다.'));
  box.append(textNode('p', 'muted', '사건 설명은 아직 실행하지 않았습니다. 모델 목록 응답은 사건 설명이 아닙니다. 사건 설명은 보안 기록에서 따로 요청하고 확인합니다.'));
  box.append(textNode('p', 'muted', '다시 점검은 사용자가 버튼을 직접 눌러야 시작합니다.'));
  return box;
}

function explanationView(input) {
  const { event, explanation } = input ?? {};
  // 호출마다 새 요소를 만들어 이전 기록의 설명이 남지 않게 합니다.
  const box = document.createElement('div');
  box.className = 'explanation-view';
  const badge = modeBadge(explanation?.mode);
  const fail = (title, detail, code) => {
    // 실패·자료 없음·근거 불일치에는 data-student-explanation-event 를 붙이지 않습니다.
    if (badge) box.append(badge);
    box.append(textNode('p', 'state state-error', title));
    if (code) box.append(textNode('p', null, `오류 코드: ${code}`));
    if (detail) box.append(textNode('p', null, detail));
    box.append(textNode('p', 'muted', '기록은 그대로입니다. 이 실패는 접속 판정이나 보안 기록과 별개이며 과제 실패가 아닙니다.'));
    return box;
  };

  if (!event || typeof event !== 'object') {
    box.append(textNode('p', 'state state-empty', '보안 기록에서 기록을 먼저 고르세요'));
    return box;
  }
  if (!explanation || explanation.status === 'idle') {
    box.append(textNode('p', 'state state-empty', `사건 ${event.id ?? ''}의 설명을 아직 요청하지 않았습니다`));
    return box;
  }
  if (explanation.status === 'loading') {
    if (badge) box.append(badge);
    box.append(textNode('p', 'state state-loading', `사건 ${event.id ?? ''} 설명 요청 중`));
    return box;
  }
  if (explanation.status === 'error') {
    return fail(`AI 설명 실패: ${explanation.error?.message ?? '확인 불가'}`, null, safeCode(explanation.error?.code));
  }
  const data = explanation.status === 'ok' ? explanation.data : null;
  if (!data || typeof data !== 'object' || typeof data.summary !== 'string' || !data.summary || event.id == null) {
    return fail('설명을 쓸 수 없습니다: 확인 불가(설명 형식이 맞지 않음)', '받은 설명의 형식을 확인할 수 없어 내용을 표시하지 않습니다.', 'EXPLANATION_FORMAT');
  }
  // 다른 기록의 설명이 늦게 도착한 경우를 막습니다.
  const claimed = data.eventId ?? data.event?.id ?? explanation.eventId;
  if (claimed != null && String(claimed) !== String(event.id)) {
    return fail('설명을 쓸 수 없습니다: 선택한 기록과 다른 기록의 설명입니다', `선택한 기록: ${event.id} / 설명이 가리키는 기록: ${String(claimed)}`, 'WRONG_EVENT');
  }
  if (data.executed !== false || data.requiresHumanConfirmation !== true) {
    return fail('설명을 쓸 수 없습니다: 이미 실행했다고 답했거나 사람 확인 조건이 없는 설명입니다', 'AI가 조치를 실행했다는 설명은 사용하지 않습니다.', 'EXPLANATION_EXECUTED');
  }
  const evidence = Array.isArray(event.evidence) ? event.evidence : [];
  const byId = new Map(evidence.map(x => [x?.id, x]));
  const ids = Array.isArray(data.evidenceIds) ? data.evidenceIds : null;
  if (!ids || !ids.length) {
    return fail('설명을 쓸 수 없습니다: 인용한 근거가 없습니다(근거가 부족함)', '근거 없이 지어낸 설명은 표시하지 않습니다.', 'INSUFFICIENT_EVIDENCE');
  }
  const unknownIds = ids.filter(id => !byId.has(id));
  if (unknownIds.length) {
    return fail('설명을 쓸 수 없습니다: 이 기록에 없는 근거를 인용했습니다(근거가 맞지 않음)', `기록에 없는 근거 ID: ${unknownIds.map(String).join(', ')}`, 'EVIDENCE_MISMATCH');
  }
  const proposals = Array.isArray(data.proposals) ? data.proposals : [];
  const badProposal = proposals.find(p => !Array.isArray(p?.evidenceIds) || !p.evidenceIds.length || p.evidenceIds.some(id => !byId.has(id)));
  if (badProposal) {
    return fail('설명을 쓸 수 없습니다: 제안의 근거가 이 기록과 맞지 않습니다(근거가 맞지 않음)', null, 'PROPOSAL_EVIDENCE_MISMATCH');
  }

  // 여기까지 통과한 설명만 성공 표식을 붙입니다.
  box.setAttribute('data-student-explanation-event', String(event.id));
  if (badge) box.append(badge);
  box.append(textNode('p', 'explanation-id', `사건 ID: ${event.id}`));
  box.append(textNode('h4', null, 'AI 설명(참고용)'));
  box.append(textNode('p', 'explanation-summary', data.summary));
  box.append(textNode('p', 'muted', 'AI 설명은 해석입니다. 사실 판단은 아래 근거 글과 연동 시스템이 알려 준 상태로 합니다.'));

  box.append(textNode('h5', null, '인용한 근거'));
  const ul = document.createElement('ul');
  for (const id of ids) ul.append(textNode('li', null, `${id} — ${byId.get(id)?.text ?? ''}`));
  box.append(ul);

  box.append(textNode('h5', null, '규칙'));
  const rules = Array.isArray(event.rules) ? event.rules : [];
  if (!rules.length) box.append(textNode('p', 'muted', '규칙 없음'));
  else { const rl = document.createElement('ul'); for (const r of rules) rl.append(textNode('li', null, `${r?.id ?? '-'} — ${r?.text ?? ''}`)); box.append(rl); }

  box.append(textNode('h5', null, '확인 불가 상태'));
  const labels = { access: '접속', session: '세션', device: '기기' };
  const st = event.state && typeof event.state === 'object' ? event.state : {};
  const unk = Object.keys(labels).filter(k => st[k] === 'unknown' || !Object.hasOwn(st, k) || typeof st[k] !== 'string');
  if (!unk.length) box.append(textNode('p', null, '없음'));
  else { const ul2 = document.createElement('ul'); for (const k of unk) ul2.append(textNode('li', null, `${labels[k]}: 확인 불가(unknown) — 정상이나 안전으로 보지 않습니다`)); box.append(ul2); }

  box.append(textNode('h5', null, '조치 제안'));
  if (!proposals.length) {
    const none = Array.isArray(event.supportedActions) && event.supportedActions.length === 0
      ? '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상)'
      : 'AI가 제안한 조치가 없습니다';
    box.append(textNode('p', null, none));
  } else {
    const pl = document.createElement('ul');
    for (const p of proposals) pl.append(textNode('li', null, `${p.action}: ${p.reason ?? ''} (근거 ${p.evidenceIds.join(', ')}) · 사람 확인이 필요하며 실행되지 않았습니다`));
    box.append(pl);
  }
  return box;
}

// 19단계: AI 제안과 서버 처리 결과 분리 표시 (renderAction)
// 이 함수는 상태를 그리기만 합니다. 버튼·확인 번호·요청은 만들지 않고 제공 화면의 버튼을 쓰게 안내합니다.
function actionView(input) {
  const { status, event, actionId, target, receipt, observation, message, confirmationExpiresAt, error } = input ?? {};
  // 호출마다 새 요소를 만들어 이전 조치 표시가 남지 않게 합니다.
  const box = document.createElement('div');
  box.className = 'action-view';
  const supported = Array.isArray(event?.supportedActions) ? event.supportedActions : [];

  if (!status || status === 'idle') {
    box.append(textNode('p', 'state state-empty', '아직 미실행(idle)'));
    if (!event) box.append(textNode('p', 'muted', '보안 기록에서 기록을 먼저 고르세요.'));
    else if (!supported.length) box.append(textNode('p', 'muted', '이 기록에는 연동 시스템이 지원하는 조치가 없어 「조치 준비」 버튼이 나오지 않는 것이 정상입니다.'));
    else box.append(textNode('p', 'muted', 'AI 제안은 실행이 아닙니다. 제공 화면의 「조치 준비」 버튼으로 시작합니다.'));
    return box;
  }

  const known = ['loading', 'executing', 'prepared', 'pending', 'succeeded', 'denied', 'failed', 'unknown', 'error', 'expired'];
  const isKnown = known.includes(status);
  // 현재 사건·조치와 다른 영수증은 현재 결과로 쓰지 않습니다.
  const wrongEvent = receipt?.eventId != null && event?.id != null && String(receipt.eventId) !== String(event.id);
  const wrongAction = receipt?.actionId != null && actionId != null && String(receipt.actionId) !== String(actionId);
  if (isKnown && (wrongEvent || wrongAction)) {
    box.append(textNode('p', 'state state-error', '확인 불가(unknown): 현재 선택한 사건·조치와 다른 처리 결과입니다. 이 결과는 쓰지 않습니다.'));
    box.append(textNode('p', 'muted', '효과 없음으로도 성공으로도 판단하지 말고, 제공 화면의 「연동 시스템 결과만 재조회」를 사용하세요.'));
    return box;
  }

  const effectConfirmed = status === 'succeeded' && observation && observation.effectApplied === true;
  const view = (() => {
    switch (status) {
      case 'loading': return ['state-loading', '조치 상태 확인 중(loading). 결과는 아직 없습니다.'];
      case 'prepared': return ['state-empty', `준비됨·미실행(prepared). 아직 서버에 전달하지 않았습니다. 확인 기한: ${confirmationExpiresAt ?? '기한 정보 없음'}`];
      case 'executing': return ['state-loading', '서버에 전달 중(executing). 효과는 아직 확인되지 않았습니다. 결과가 나올 때까지 끝난 것으로 보지 않습니다.'];
      case 'pending': return ['state-loading', '서버 접수·처리 중(pending). 서버가 받았다는 확인(ACK)일 뿐 효과가 확인된 것은 아닙니다.'];
      case 'succeeded': return effectConfirmed
        ? ['state-ok', '효과 확인(succeeded). 연동 시스템이 효과를 관측했습니다.']
        : ['state-error', '결과 불명(unknown): 효과 관측(effectApplied: true)이 없어 효과 확인으로 쓰지 않습니다. 효과 없음으로도 성공으로도 판단하지 말고 결과만 재조회하세요.'];
      case 'denied': return ['state-error', '거절(denied). 연동 시스템이 조치를 거절했습니다.'];
      case 'failed': return ['state-error', '실패(failed). 연동 시스템에서 조치가 실패했습니다.'];
      case 'unknown': return ['state-error', '결과 불명(unknown). 효과 없음으로도 성공으로도 판단하지 마세요. 제공 화면의 「연동 시스템 결과만 재조회」로 결과만 다시 확인하세요.'];
      case 'expired': return ['state-error', '확인 기한 지남(expired). 이 조치는 실행되지 않았습니다. 「조치 준비」부터 다시 하세요.'];
      case 'error': return ['state-error', `요청 처리 안 됨(error): ${safeCode(error?.code)} · ${error?.message ?? message ?? '확인 불가'}`];
      default: return ['state-error', `확인 불가(unknown): 알 수 없는 처리 상태입니다(${String(status).slice(0, 30)}). 성공으로 보지 않습니다.`];
    }
  })();
  box.append(textNode('p', `state ${view[0]}`, view[1]));
  if (message && status !== 'error') box.append(textNode('p', null, `메시지: ${message}`));

  const lines = [];
  if (event?.id != null) lines.push(`사건 ID: ${event.id}`);
  const evIds = Array.isArray(event?.evidence) ? event.evidence.map(x => x?.id).filter(v => v != null) : [];
  if (evIds.length) lines.push(`근거 ID: ${evIds.join(', ')}`);
  if (actionId != null) lines.push(`조치(actionId): ${actionId}`);
  if (target?.id != null) lines.push(`실제 대상(target.id): ${target.id}`);
  if (target?.generation != null) lines.push(`대상 세대(target.generation): ${target.generation}`);
  if (receipt?.requestId != null) lines.push(`요청 번호(requestId): ${receipt.requestId}`);
  if (receipt?.receiptId != null) lines.push(`접수증(receiptId): ${receipt.receiptId}`);
  if (receipt?.version != null) lines.push(`버전(version): ${receipt.version}`);
  if (effectConfirmed) {
    lines.push(`관측 시각(observedAt): ${observation.observedAt ?? '시각 없음'}`);
    lines.push('effectApplied: true');
  }
  if (lines.length) {
    const ul = document.createElement('ul');
    for (const l of lines) ul.append(textNode('li', null, l));
    box.append(ul);
  }
  box.append(textNode('p', 'muted', 'AI 제안은 실행이 아닙니다. 사람 확인 → 서버 전달 → 서버 결과 재조회 순서로만 처리되며, 확인과 집행은 제공 화면의 버튼으로 합니다. 이 칸은 상태만 보여 줍니다.'));

  if (event?.id != null) box.setAttribute('data-student-action-event', String(event.id));
  if (receipt?.requestId != null) box.setAttribute('data-student-action-request', String(receipt.requestId));
  return box;
}
// 20단계: 설치 패키지의 정확한 버전과 OSV 취약점 정보 대조 표시 (renderVulnerabilities)
const VULN_OVERALL = Object.freeze({
  complete: '모두 조회',
  partial: '일부 조회 실패',
  not_checked: '아직 조회 안 함',
  not_configured: '조회 준비 미완료',
  unverifiable: 'lock 파일 확인 불가',
});
const VULN_PACKAGE = Object.freeze({
  known_vulnerabilities: '알려진 항목 있음',
  none_found: '알려진 항목 없음',
  unverifiable: '조회 확인 불가',
});

function vulnerabilitiesView(input) {
  const { status, mode, data, error } = input ?? {};
  // 호출마다 새 요소를 만들어 오류·조회 중에 이전 표가 현재 결과처럼 남지 않게 합니다.
  const box = document.createElement('div');
  box.className = 'vulnerabilities-view';
  const badge = modeBadge(mode);
  if (badge) box.append(badge);

  if (!status || status === 'idle') {
    box.append(textNode('p', 'state state-empty', '조회 전'));
    box.append(textNode('p', 'muted', '조회하지 않은 것은 「취약점 없음」이 아닙니다. 조회는 사용자가 버튼을 직접 눌러 시작합니다.'));
    return box;
  }
  if (status === 'loading') { box.append(textNode('p', 'state state-loading', '조회 중')); return box; }
  if (status === 'error') {
    box.append(textNode('p', 'state state-error', `조회 실패: ${error?.message ?? '확인 불가'}`));
    box.append(textNode('p', null, `오류 코드: ${safeCode(error?.code)}`));
    box.append(textNode('p', 'muted', '조회에 실패한 것이며 「취약점 없음」이 아닙니다. 다시 조회하려면 사용자가 조회 버튼을 직접 누르세요. 자동으로 다시 요청하지 않습니다.'));
    return box;
  }
  if (status !== 'ok' || !data || typeof data !== 'object') {
    box.append(textNode('p', 'state state-error', '확인 불가: 조회 결과 형식을 확인할 수 없습니다. 「취약점 없음」이 아닙니다.'));
    return box;
  }

  const overall = Object.hasOwn(VULN_OVERALL, data.status) ? `${VULN_OVERALL[data.status]}(${data.status})` : `확인 불가(${safeCode(data.status)})`;
  const complete = data.status === 'complete';
  box.append(textNode('p', `state ${complete ? 'state-ok' : 'state-empty'}`, `전체 조회 상태: ${overall}`));
  box.append(textNode('p', null, `lockfileVersion: ${data.lockfileVersion ?? '확인 불가'}`));
  box.append(textNode('p', null, `lockfileHash: ${data.lockfileHash ?? '확인 불가'}`));
  box.append(textNode('p', null, `조회 시각(checkedAt): ${data.checkedAt ?? '시각 없음'}`));
  if (!complete) box.append(textNode('p', 'muted', '전체 조회가 끝나지 않았습니다. 조회하지 못한 항목은 「취약점 없음」이 아닙니다.'));

  const packages = Array.isArray(data.packages) ? data.packages : [];
  if (!packages.length) {
    box.append(textNode('p', 'state state-empty', complete ? '조회된 패키지가 없습니다' : '표시할 패키지 결과가 없습니다(조회하지 않았거나 확인할 수 없음). 「취약점 없음」이 아닙니다.'));
    return box;
  }
  const ul = document.createElement('ul');
  ul.className = 'vulnerabilities-list';
  for (const p of packages) {
    const li = textNode('li', 'vulnerability-row', '');
    li.setAttribute('data-student-package-name', String(p?.name ?? ''));
    li.setAttribute('data-student-package-version', String(p?.version ?? ''));
    const st = Object.hasOwn(VULN_PACKAGE, p?.status) ? `${VULN_PACKAGE[p.status]}(${p.status})` : `확인 불가(${safeCode(p?.status)})`;
    li.append(textNode('strong', null, `${p?.name ?? '이름 없음'} ${p?.version ?? '버전 확인 불가'}`));
    li.append(textNode('p', null, `결과: ${st}`));
    li.append(textNode('p', null, `출처(source): ${p?.source ?? '확인 불가'} · 조회 시각: ${p?.checkedAt ?? '시각 없음'}`));
    const vulns = Array.isArray(p?.vulnerabilities) ? p.vulnerabilities : [];
    if (p?.status === 'unverifiable') {
      li.append(textNode('p', 'state state-error', vulns.length ? '일부 확인·전체 조회 확인 불가: 아래 받은 취약점 ID는 그대로 보여 줍니다. 그 밖의 항목은 확인할 수 없습니다.' : '조회를 확인할 수 없습니다. 「취약점 없음」이 아닙니다.'));
    } else if (p?.status === 'none_found') {
      li.append(textNode('p', 'muted', '위 출처·정확한 설치 버전·조회 시각 기준으로 알려진 항목을 찾지 못했습니다. 다른 출처나 이후의 변화까지 보장하지 않습니다.'));
    }
    if (vulns.length) {
      const vl = document.createElement('ul');
      for (const v of vulns) vl.append(textNode('li', null, `${v?.id ?? '-'} · 수정 시각(modified): ${v?.modified ?? '확인 불가'}`));
      li.append(vl);
    }
    ul.append(li);
  }
  box.append(ul);
  return box;
}
export function createStudentView() {
  return {
    renderIdentity(input) {
      const { me, devices, sessions } = input ?? {};
      const box = document.createElement('div');
      box.className = 'identity-view';
      const mode = me?.mode;
      const badge = modeBadge(mode);

      if (!me || me.status === 'loading') {
        box.append(textNode('p', 'state state-loading', '불러오는 중'));
        if (badge) box.append(badge);
        return box;
      }
      if (me.status === 'error') {
        // 이전 사용자·기기·세션 값은 그리지 않습니다.
        box.append(textNode('p', 'state state-error', `연결 실패: ${me.error?.message ?? '확인 불가'}`));
        if (badge) box.append(badge);
        return box;
      }
      const d = me.status === 'ok' ? me.data : null;
      if (!d || !d.user || !d.device || !d.session) {
        box.append(textNode('p', 'state state-error', '확인 불가: 로그인 정보 형식이 올바르지 않습니다.'));
        if (badge) box.append(badge);
        return box;
      }
      if (badge) box.append(badge);
      box.append(textNode('p', 'identity-user', `사용자: ${d.user.label || d.user.id}`));
      box.append(stateLine('device', `현재 기기(${d.device.label || d.device.id})`, deviceStatusText(d.device.status), isOkStatus('device', d.device.status)));
      box.append(stateLine('session', `세션(${d.session.id})`, sessionStatusText(d.session.status), isOkStatus('session', d.session.status)));
      box.append(listSummary('등록 기기', devices, x => `${x.label || x.id} · ${deviceStatusText(x.status)}`));
      box.append(listSummary('세션 목록', sessions, x => `${x.id} · ${sessionStatusText(x.status)}`));
      return box;
    },
    renderDecision(input) { return decisionView(input); },
    renderEvents(input) { return eventsView(input); },
    renderStatus(input) { return statusView(input); },
    renderVulnerabilities(input) { return vulnerabilitiesView(input); },
    renderAiConnection(input) { return aiConnectionView(input); },
    renderExplanation(input) { return explanationView(input); },
    renderAction(input) { return actionView(input); },
  };
}