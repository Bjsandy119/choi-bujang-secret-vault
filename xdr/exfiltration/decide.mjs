const PATTERNS = Object.freeze({
  largeTransfer: /처음 보는|외부 주소|외부 전송|전송.{0,20}반복|연속 전송|쓰지 않던 포트|자료실 전체|명령 통로|두 곳/iu,
  unusualDestination: /처음 보는|다른 주소|평소와 다른|평소 목적지|수업 자료 주소|처음 보는 목적지/iu,
  archive: /압축|archive|zip|tar|backup/iu,
});
function safeText(alert) { const data=alert?.data&&typeof alert.data==='object'?alert.data:{}; return [alert?.rule?.description,...Object.entries(data).filter(([k])=>!/password|token|secret|authorization|api.?key/iu.test(k)).map(([,v])=>typeof v==='string'||typeof v==='number'?String(v):'')].filter(Boolean).join(' '); }
export function decide(alert) {
  const text=safeText(alert); const level=Number(alert?.rule?.level)||0; const data=alert?.data&&typeof alert.data==='object'?alert.data:{};
  const bytes=Number(data.bytes??data.bytes_sent??data.transferred_bytes)||0; const files=Number(data.files)||0; const count=Number(data.count??data.transfers)||0;
  const destination=typeof data.dstip==='string'&&data.dstip.length>0 || typeof data.destination==='string'&&data.destination.length>0;
  const highRisk=PATTERNS.largeTransfer.test(text)||PATTERNS.unusualDestination.test(text)||PATTERNS.archive.test(text)||count>=8||files>=20;
  if (level>=10 && destination && bytes>=50000000 && highRisk) return {action:'block',confidence:0.93,reason:'large-repeated-or-unusual-external-transfer'};
  if (level>=5 && destination && (bytes>=300000 || count>=3 || /실패|명령 통로|일부만|평소 목적지|다른 주소|수업 자료 주소/iu.test(text))) return {action:'alert',confidence:0.61,reason:'unusual-transfer-needs-review'};
  return {action:'record',confidence:0.16,reason:'no-material-exfiltration-pattern'};
}

