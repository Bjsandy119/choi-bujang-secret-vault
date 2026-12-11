const PATTERNS = Object.freeze({
  sql: /(?:union\s+select|select.{0,40}from|or\s+1\s*=\s*1|sleep\s*\()/iu,
  script: /<\s*script|javascript\s*:|스크립트.{0,20}삽입/iu,
  traversal: /(?:\.\.\/|%2e%2e|%252e|경로.{0,20}(?:이탈|거슬러))/iu,
  command: /(?:명령\s*구분자|command.{0,12}separator)/iu,
  repeated: /(?:반복|연속|\d+\s*번)/u,
});
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const decision = (action, confidence, reason) => ({ action, confidence, reason });
export function decide(alert) {
  const data = alert?.data && typeof alert.data === 'object' ? alert.data : {};
  const description = String(alert?.rule?.description ?? '');
  const request = [description, data.url, data.uri, data.query, data.path].filter(value => typeof value === 'string').join(' ');
  let decoded = request; try { decoded = decodeURIComponent(request); } catch {}
  const level = number(alert?.rule?.level);
  const count = number(data.count ?? data.requests ?? data.attempts);
  const hasSource = typeof data.srcip === 'string' && data.srcip.length > 0;
  const signal = PATTERNS.sql.test(decoded) || PATTERNS.script.test(decoded) || PATTERNS.traversal.test(decoded) || PATTERNS.command.test(decoded) || /(?:SQL\s*(?:구문|표식)|스크립트\s*(?:표기|표식)|경로.{0,12}(?:거슬러|이탈)|데이터베이스\s*조회|구분자\s*표기|주입처럼)/iu.test(description);
  const repeated = count >= 8 && PATTERNS.repeated.test(description);
  if (hasSource && level >= 10 && repeated && signal) return decision('block', 0.93, 'repeated-source-injection-pattern');
  if ((hasSource && level >= 5 && count >= 1) || signal) return decision('alert', 0.58, 'single-or-ambiguous-injection-signal');
  return decision('record', 0.16, 'no-injection-pattern');
}

