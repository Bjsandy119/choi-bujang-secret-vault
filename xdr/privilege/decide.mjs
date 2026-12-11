const PATTERNS = Object.freeze({
  adminGroup: /(?:관리자|administrators).{0,20}(?:그룹|group).{0,16}(?:추가|들어가|제거|빠진|다시|변경)|(?:group|administrators).{0,20}(?:added|removed|changed)/iu,
  command: /관리자 명령|관리자 권한.{0,12}명령|권한 명령|privileged command/iu,
  elevation: /권한 상승|관리자 권한으로 바뀌|세션.{0,12}관리자/iu,
  otherAccount: /다른 계정의 권한|다른 계정.{0,12}관리자 명령/iu,
});
function safeText(alert) { const data=alert?.data&&typeof alert.data==='object'?alert.data:{}; return [alert?.rule?.description,...Object.entries(data).filter(([k])=>!/password|token|secret|authorization|api.?key/iu.test(k)).map(([,v])=>typeof v==='string'||typeof v==='number'?String(v):'')].filter(Boolean).join(' '); }
export function decide(alert) {
  const text=safeText(alert); const level=Number(alert?.rule?.level)||0; const data=alert?.data&&typeof alert.data==='object'?alert.data:{}; const count=Number(data.count??data.failures??data.attempts)||0;
  const groupChange=PATTERNS.adminGroup.test(text); const command=PATTERNS.command.test(text); const elevation=PATTERNS.elevation.test(text);
  const remoteOrOdd=/원격 주소|처음 보는 주소|요청 주소는 처음 봅니다|수업 시간 밖|업무 시간 밖|업무처럼 보이지 않는 시각|방금 관리자가 된|곧바로|1분 뒤|다른 계정/iu.test(text);
  const immediateCorrelation=/곧바로|즉시|바로/iu.test(text);
  const cancelled=/취소|취소됐/iu.test(text);
  const clear=(groupChange&&(remoteOrOdd||count>=2||(command&&immediateCorrelation))) || (command&&remoteOrOdd) || (elevation&&remoteOrOdd) || PATTERNS.otherAccount.test(text);
  if (level>=10&&clear) return {action:'block',confidence:0.93,reason:'correlated-privilege-escalation-evidence'};
  const failedCommand=command&&/실패/iu.test(text);
  const isolatedElevation=elevation&&!cancelled;
  const isolatedCommand=command&&!groupChange&&!remoteOrOdd&&!cancelled;
  const newLocalGroup=/새 로컬 그룹이 하나 만들어졌|new local group created/iu.test(text);
  if (level>=5&&(failedCommand||isolatedElevation||isolatedCommand||newLocalGroup)) return {action:'alert',confidence:0.61,reason:'single-or-incomplete-privilege-signal'};
  return {action:'record',confidence:0.16,reason:'no-material-privilege-change'};
}
