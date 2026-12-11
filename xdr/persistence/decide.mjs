const PATTERNS = Object.freeze({
  service: /service|systemd|daemon|서비스/iu,
  task: /scheduled|task|cron|예약 작업|작업/iu,
  startup: /startup|autorun|시작 폴더|시작 프로그램|시작 항목/iu,
  maliciousEvidence: /unsigned|서명 없는|임시 폴더|temp|처음 보는|평소 목록에 없는|unknown|임의 문자열/iu,
});
function safeText(alert) { const data=alert?.data&&typeof alert.data==='object'?alert.data:{}; return [alert?.rule?.description,...Object.entries(data).filter(([k])=>!/password|token|secret|authorization|api.?key/iu.test(k)).map(([,v])=>typeof v==='string'||typeof v==='number'?String(v):'')].filter(Boolean).join(' '); }
export function decide(alert) {
  const text=safeText(alert); const level=Number(alert?.rule?.level)||0; const data=alert?.data&&typeof alert.data==='object'?alert.data:{}; const count=Number(data.count??data.failures??data.attempts)||0;
  const service=PATTERNS.service.test(text), task=PATTERNS.task.test(text), startup=PATTERNS.startup.test(text);
  const explicit=PATTERNS.maliciousEvidence.test(text);
  const clear=(service&&explicit&&( /실행 파일이 바뀌|새 서비스|등록이 연속|서비스 등록|다시 켜도 남/iu.test(text) || /임시 폴더/iu.test(text))) || (task&&explicit&&(/임시 폴더|수업 시간 밖|임의 문자열/iu.test(text))) || (startup&&/평소 목록에 없는|처음 보는/iu.test(text)) || (startup&&task&&/같은 임시 파일/iu.test(text)) || (service&&/서명 없는/iu.test(text)&&count>=3);
  if (level>=10 && clear) return {action:'block',confidence:0.92,reason:'correlated-unsigned-persistence-change'};
  if (level>=5 && (service||task||startup||/실행 파일|임시 폴더|권한/iu.test(text))) return {action:'alert',confidence:0.63,reason:'persistence-change-needs-review'};
  return {action:'record',confidence:0.16,reason:'no-actionable-persistence-pattern'};
}

