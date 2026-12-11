const PATTERNS = Object.freeze({
  cve: /(?:cve[-_ ]?2021[-_ ]?44228|log4shell)/iu,
  remoteLookup: /\$\{\s*(?:[a-z0-9_./-]+\s*\/\s*)?jndi\s*:\s*(?:ldap|rmi)\s*:/iu,
  weak: /jndi|cve[-_ ]?2021[-_ ]?44228|log4shell|취약점|점검|조회.{0,12}(?:잘린|fragment)|library|중괄호/iu,
});
function safeText(alert) { const data=alert?.data&&typeof alert.data==='object'?alert.data:{}; return [alert?.rule?.description,...Object.entries(data).filter(([k])=>!/password|token|secret|authorization|api.?key/iu.test(k)).map(([,v])=>typeof v==='string'||typeof v==='number'?String(v):'')].filter(Boolean).join(' '); }
export function decide(alert) {
  const text=safeText(alert); let decoded=text; try { decoded=decodeURIComponent(text); } catch {}
  const level=Number(alert?.rule?.level)||0;
  if (PATTERNS.remoteLookup.test(decoded)) return {action:'block',confidence:0.97,reason:'explicit-jndi-remote-lookup'};
  if (level>=5 && (PATTERNS.cve.test(text) || PATTERNS.weak.test(text))) return {action:'alert',confidence:0.62,reason:'weak-known-cve-indicator-review'};
  return {action:'record',confidence:0.16,reason:'no-known-cve-pattern'};
}

