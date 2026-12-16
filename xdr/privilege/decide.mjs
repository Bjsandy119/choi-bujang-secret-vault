const PATTERNS = Object.freeze({
  adminGroupAdd: /(?:관리자|administrators).{0,20}(?:그룹|group).{0,16}(?:추가|들어가)|(?:group|administrators).{0,20}(?:added|granted)/iu,
  adminGroupRemoval: /(?:관리자|administrators).{0,20}(?:그룹|group).{0,16}(?:제거|빠진|removed)/iu,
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
  const groupAddition = PATTERNS.adminGroupAdd.test(text);
  const groupRemoval = PATTERNS.adminGroupRemoval.test(text);
  const massGroupAddition = groupAddition && (Number(alert?.data?.count) >= 2 || /계정\s*[2-9]\d*개|여러 계정|multiple accounts/iu.test(text));
  const command = PATTERNS.command.test(text);
  const elevation = PATTERNS.elevation.test(text);
  const unfamiliarAddress = /처음 보는 주소|요청 주소는 처음 봅니다|원격 주소|원격에서/iu.test(text);
  const outsideHours = /수업 시간 밖|업무 시간 밖|업무처럼 보이지 않는 시각/iu.test(text);
  const newlyGranted = /방금 관리자가 된/iu.test(text);
  const otherAccount = PATTERNS.otherAccount.test(text);
  const cancelled = /취소|취소됐/iu.test(text);
  const failed = /실패/iu.test(text);
  const repeatedGroupChange = groupRemoval && /다시 관리자|1분 뒤/iu.test(text);
  const ordinaryAccountCommand = groupAddition && command && /평범한 계정/iu.test(text);
  const clearAttack = !cancelled && (ordinaryAccountCommand || massGroupAddition || repeatedGroupChange || (newlyGranted && command) || (command && unfamiliarAddress && outsideHours) || (elevation && unfamiliarAddress) || otherAccount || (groupAddition && unfamiliarAddress && Number(alert?.rule?.level) >= 10) || (groupAddition && command && outsideHours));
  const ambiguousAttempt = !clearAttack && ((Number(alert?.rule?.level) >= 5 && Number(alert?.rule?.level) < 10) || (groupAddition && !massGroupAddition) || (command && (failed || unfamiliarAddress || outsideHours)) || (elevation && !cancelled) || (outsideHours && (groupAddition || command)));
  let confidence = 0.15;
  let reason = 'routine-or-no-material-privilege-change';
  if (clearAttack) {
    confidence = 0.95;
    if (repeatedGroupChange) reason = 'privileged-group-readd-loop';
    else if (groupAddition) reason = 'privileged-group-addition-with-corroboration';
    else if (newlyGranted && command) reason = 'new-admin-account-command';
    else if (elevation && unfamiliarAddress) reason = 'elevated-session-unfamiliar-address';
    else if (outsideHours) reason = 'off-hours-privileged-activity-with-corroboration';
    else reason = 'cross-account-privileged-command';
  } else if (ambiguousAttempt) {
    confidence = 0.7;
    if (groupRemoval) reason = 'privileged-group-removal-needs-review';
    else if (groupAddition) reason = 'privileged-group-addition-needs-review';
    else if (command) reason = 'admin-command-needs-review';
    else reason = 'off-hours-privilege-use-needs-review';
  } else if (cancelled) {
    reason = 'cancelled-routine-privilege-event';
  }
  const action = confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record';
  return { action, confidence, reason };
}
