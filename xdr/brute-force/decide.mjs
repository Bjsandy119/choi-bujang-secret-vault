const PATTERNS = Object.freeze({
  failureBurst: /(?:login|authentication|로그인).{0,50}(?:failure|failed|실패)/iu,
  passwordSpray: /(?:multiple|several|many|여러|계정.{0,8}개).{0,50}(?:account|계정)/iu,
  repeatedCredential: /비밀번호.{0,30}(?:연속|넣었|바꿔)/u,
});
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const decision = (action, confidence, reason) => ({ action, confidence, reason });
export function decide(alert) {
  const data = alert?.data && typeof alert.data === 'object' ? alert.data : {};
  const description = String(alert?.rule?.description ?? '');
  const text = description + ' ' + Object.entries(data).filter(([key]) => !/password|token|secret|authorization|api.?key/iu.test(key)).map(([, value]) => typeof value === 'string' || typeof value === 'number' ? String(value) : '').join(' ');
  const level = number(alert?.rule?.level);
  const count = number(data.count ?? data.failures ?? data.attempts ?? data.requests);
  const accounts = Array.isArray(data.accounts) ? data.accounts.length : typeof data.accounts === 'string' ? data.accounts.split(/[;,\s]+/u).filter(Boolean).length : 0;
  const hasSource = typeof data.srcip === 'string' && data.srcip.length > 0;
  const failure = PATTERNS.failureBurst.test(text) || /실패/u.test(description) || PATTERNS.repeatedCredential.test(description);
  const spray = accounts >= 3 || (PATTERNS.passwordSpray.test(description) && count >= 15);
  if (hasSource && level >= 10 && failure && (count >= 15 || spray)) return decision('block', 0.94, 'repeated-source-login-failures');
  if (level >= 5 && failure && (count >= 3 || spray)) return decision('alert', 0.62, 'ambiguous-login-failure-needs-review');
  return decision('record', 0.18, 'no-clear-login-attack');
}

