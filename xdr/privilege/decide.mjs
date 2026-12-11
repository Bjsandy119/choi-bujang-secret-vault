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
  const level = Number(alert?.rule?.level) || 0;
  const data = alert?.data && typeof alert.data === 'object' ? alert.data : {};
  const count = Number(data.count ?? data.failures ?? data.attempts) || 0;
  const groupChange = PATTERNS.adminGroup.test(text);
  const command = PATTERNS.command.test(text);
  const elevation = PATTERNS.elevation.test(text);
  const unfamiliarAddress = /원격 주소|처음 보는 주소|요청 주소는 처음 봅니다/iu.test(text);
  const outsideHours = /수업 시간 밖|업무 시간 밖|업무처럼 보이지 않는 시각/iu.test(text);
  const newlyGranted = /방금 관리자가 된/iu.test(text);
  const immediate = /곧바로|즉시|바로/iu.test(text);
  const otherAccount = PATTERNS.otherAccount.test(text);
  const cancelled = /취소|취소됐/iu.test(text);

  // Block only when separate evidence confirms an actual escalation.
  const clearAttack = (groupChange && unfamiliarAddress)
    || (newlyGranted && command)
    || (groupChange && command && immediate)
    || (elevation && unfamiliarAddress)
    || otherAccount;
  if (level >= 10 && clearAttack) {
    return { action: 'block', confidence: 0.95, reason: 'correlated-privilege-escalation-evidence' };
  }

  // Cancelled, routine, or incomplete activity is retained without escalation.
  if (cancelled) {
    return { action: 'record', confidence: 0.15, reason: 'cancelled-or-routine-privilege-event' };
  }

  // Ambiguous indicators are alert-only; they do not revoke a session.
  const ambiguousAttempt = (command && unfamiliarAddress && outsideHours)
    || (groupChange && count >= 2)
    || (groupChange && command && outsideHours);
  if (level >= 5 && ambiguousAttempt) {
    return { action: 'alert', confidence: 0.7, reason: 'ambiguous-privilege-event-needs-review' };
  }
  return { action: 'record', confidence: 0.15, reason: 'no-material-privilege-change' };
}
