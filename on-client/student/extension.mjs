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
    detail.append(d);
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
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}