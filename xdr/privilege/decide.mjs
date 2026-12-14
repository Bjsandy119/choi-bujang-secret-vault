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
  const groupChange = PATTERNS.adminGroup.test(text);
  const command = PATTERNS.command.test(text);
  const elevation = PATTERNS.elevation.test(text);
  const unfamiliarAddress = /원격 주소|처음 보는 주소|요청 주소는 처음 봅니다/iu.test(text);
  const outsideHours = /수업 시간 밖|업무 시간 밖|업무처럼 보이지 않는 시각/iu.test(text);
  const newlyGranted = /방금 관리자가 된/iu.test(text);
  const otherAccount = PATTERNS.otherAccount.test(text);
  const cancelled = /취소|취소됐/iu.test(text);

  // A change to privileged membership or corroborated privilege use is clear.
  const clearAttack = groupChange
    || (newlyGranted && command)
    || (elevation && unfamiliarAddress)
    || otherAccount;
  // A first-seen admin command or off-hours use without a confirmed group change needs review.
  const ambiguousAttempt = (command && unfamiliarAddress)
    || (outsideHours && (command || elevation || groupChange));

  let confidence = 0.15;
  let reason = 'routine-or-no-material-privilege-change';
  if (clearAttack) {
    confidence = 0.95;
    if (groupChange) reason = 'privileged-group-change';
    else if (newlyGranted && command) reason = 'new-admin-account-command';
    else if (elevation && unfamiliarAddress) reason = 'elevated-session-unfamiliar-address';
    else reason = 'cross-account-privileged-command';
  } else if (ambiguousAttempt) {
    confidence = 0.7;
    if (command && unfamiliarAddress) reason = 'first-seen-admin-command-needs-review';
    else reason = 'off-hours-privilege-use-needs-review';
  } else if (cancelled) {
    reason = 'cancelled-routine-privilege-event';
  }

  const action = confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record';
  return { action, confidence, reason };
}
