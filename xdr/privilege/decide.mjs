const PATTERNS = Object.freeze({
  adminGroup: /(?:관리자|administrators).{0,20}(?:그룹|group).{0,16}(?:추가|들어가|제거|빠진|다시|변경)|(?:group|administrators).{0,20}(?:added|removed|changed)/iu,
  command: /관리자 명령|관리자 권한.{0,12}명령|권한 명령|privileged command|관리자 그룹 추가와 명령 실행이 같이/iu,
  elevation: /권한 상승|관리자 권한으로 바뀌|세션.{0,12}관리자/iu,
  otherAccount: /다른 계정의 권한|다른 계정.{0,12}관리자 명령/iu,
});
function safeText(alert) {
  const data = alert?.data && typeof alert.data === 'object' ? alert.data : {};
  return [alert?.rule?.description, ...Object.entries(data)
    .filter(([key]) => !/password|token|secret|authorization|api.?key/iu.test(key))
    .map(([, value]) => typeof value === 'string' || typeof value === 'number' ? String(value) : '')]
    .filter(Boolean).join(' ');
}
export function decide(alert) {
  const text = safeText(alert);
  const data = alert?.data && typeof alert.data === 'object' ? alert.data : {};
  const count = Number(data.count ?? data.failures ?? data.attempts) || 0;
  const groupChange = PATTERNS.adminGroup.test(text);
  const command = PATTERNS.command.test(text);
  const elevation = PATTERNS.elevation.test(text);
  const unfamiliarAddress = /원격 주소|처음 보는 주소|요청 주소는 처음 봅니다/iu.test(text);
  const outsideHours = /수업 시간 밖|업무 시간 밖|업무처럼 보이지 않는 시각/iu.test(text);
  const newlyGranted = /방금 관리자가 된/iu.test(text);
  const otherAccount = PATTERNS.otherAccount.test(text);
  const cancelled = /취소|취소됐/iu.test(text);

  // Clear combinations corroborate an actual privileged change or cross-account use.
  const clearAttack = (groupChange && (unfamiliarAddress || command || count >= 4))
    || (newlyGranted && command)
    || (elevation && unfamiliarAddress)
    || otherAccount;
  const ambiguousAttempt = (command && unfamiliarAddress && outsideHours)
    || (groupChange && count >= 2)
    || (outsideHours && (groupChange || command || elevation))
    || (elevation && cancelled);

  let confidence = 0.15;
  let reason = 'routine-or-no-material-privilege-change';
  if (clearAttack) {
    confidence = 0.95;
    if (groupChange && unfamiliarAddress) reason = 'admin-group-change-unfamiliar-address';
    else if (groupChange && count >= 4) reason = 'multi-account-admin-group-change';
    else if (newlyGranted && command) reason = 'new-admin-account-command';
    else if (groupChange && command) reason = 'admin-group-change-plus-command';
    else if (elevation && unfamiliarAddress) reason = 'elevated-session-unfamiliar-address';
    else reason = 'cross-account-privileged-command';
  } else if (ambiguousAttempt) {
    confidence = 0.7;
    if (elevation && cancelled) reason = 'cancelled-elevation-attempt-needs-review';
    else if (groupChange && count >= 2) reason = 'repeated-admin-group-change-needs-review';
    else if (groupChange && command) reason = 'off-hours-admin-group-command-needs-review';
    else reason = 'first-seen-off-hours-admin-command-needs-review';
  } else if (cancelled) {
    reason = 'cancelled-routine-privilege-event';
  }

  const action = confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record';
  return { action, confidence, reason };
}
