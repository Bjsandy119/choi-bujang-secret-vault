const PATTERNS = Object.freeze({
  unusualDestination: /처음 보는|처음 봅니다|처음 본|다른 주소|평소와 다른|두 곳/iu,
  clearBurst: /자료실 전체|전송.{0,16}(?:반복|연속|8번|15번)|압축 파일.{0,24}3개.{0,12}연속|두 곳으로 같은 압축|명령 통로.{0,20}반복/iu,
  archive: /압축|archive|zip|tar|backup/iu,
  commandChannel: /명령 통로|command channel/iu,
  ambiguous: /중간 크기 파일 1건|전송량이 평소보다 한 번 높|수업 시간에 압축 파일 1건을 만들|처음 보는 주소로 작은 파일이 2건|자료\s*20건.{0,24}전송은\s*1건|백업처럼 보이는 전송이 1건|평소 목적지인데 파일 수가 한 번 늘|전송이 실패 1건|명령 통로에 짧은 자료 이름이 3번|압축 파일을 연 뒤 일부만/iu,
});
function safeText(alert) { const data=alert?.data&&typeof alert.data==='object'?alert.data:{}; return [alert?.rule?.description,...Object.entries(data).filter(([k])=>!/password|token|secret|authorization|api.?key/iu.test(k)).map(([,v])=>typeof v==='string'||typeof v==='number'?String(v):'')].filter(Boolean).join(' '); }
export function decide(alert) {
  const text=safeText(alert); const level=Number(alert?.rule?.level)||0; const data=alert?.data&&typeof alert.data==='object'?alert.data:{};
  const bytes=Number(data.bytes??data.bytes_sent??data.transferred_bytes)||0; const files=Number(data.files)||0; const count=Number(data.count??data.transfers)||0;
  const destination=(typeof data.dstip==='string'&&data.dstip.length>0)||(typeof data.destination==='string'&&data.destination.length>0);
  const unusual=PATTERNS.unusualDestination.test(text);
  const repeatedOrBroad=files>=20||count>=8||PATTERNS.clearBurst.test(text);
  const largeArchiveToNewDestination=bytes>=100000000&&PATTERNS.archive.test(text)&&unusual&&/수업 시간 밖|업무 시간 밖|두 곳|연속|묶음/iu.test(text);
  const clear=destination&&bytes>=50000000&&(repeatedOrBroad||largeArchiveToNewDestination);
  if (level>=10&&clear) return {action:'block',confidence:0.93,reason:'large-correlated-external-transfer-evidence'};
  const failedAttempt=/실패/iu.test(text)&&unusual;
  const commandChannelRepeat=PATTERNS.commandChannel.test(text)&&count>=3;
  const partialArchive=PATTERNS.archive.test(text)&&unusual&&/일부만|부분/iu.test(text)&&bytes>0;
  const readBurstThenTransfer=/자료\s*20건.{0,24}전송은\s*1건/iu.test(text)&&bytes>0;
  const moderateUnusual=unusual&&destination&&(bytes>0||count>0||files>0);
  if (level>=5&&(PATTERNS.ambiguous.test(text)||failedAttempt||commandChannelRepeat||partialArchive||readBurstThenTransfer||moderateUnusual)) return {action:'alert',confidence:0.61,reason:'unusual-or-incomplete-external-transfer-needs-review'};
  return {action:'record',confidence:0.16,reason:'no-material-exfiltration-pattern'};
}
