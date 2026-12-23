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
    renderDecision() { return '학생 구현 대기: 서버의 판정과 이유를 연결하세요.'; },
    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}