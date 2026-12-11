const MODULE_KEY = "web-injection";
const PATTERNS = Object.freeze(["sql-injection","script-injection","path-traversal","repeated-probes"]);
const asNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
function safeData(data) { return Object.entries(data && typeof data === 'object' ? data : {}).filter(([name]) => !/password|token|secret|authorization|api.?key/iu.test(name)).map(([, value]) => typeof value === 'string' || typeof value === 'number' ? String(value) : '').join(' ').toLowerCase(); }
export function decide(alert) {
  const level = asNumber(alert?.rule?.level);
  const data = alert?.data && typeof alert.data === 'object' ? alert.data : {};
  const text = (safeData(data) + ' ' + String(alert?.rule?.description ?? '')).toLowerCase();
  const count = asNumber(data.count ?? data.failures ?? data.attempts ?? data.requests);
  if (MODULE_KEY === 'brute-force') {
    const accounts = Array.isArray(data.accounts) ? data.accounts.length : (typeof data.accounts === 'string' ? data.accounts.split(/[;, ]+/u).filter(Boolean).length : 0);
    if (level >= 12 && (count >= 30 || accounts >= 3)) return { action: 'block', confidence: 0.96, reason: 'failure-burst-and-high-severity' };
    if (count >= 10 || accounts >= 3 || level >= 10) return { action: 'alert', confidence: 0.72, reason: 'ambiguous-login-burst' };
    return { action: 'record', confidence: 0.18, reason: 'below-brute-force-threshold' };
  }
  if (MODULE_KEY === 'web-injection') {
    let decoded = text; try { decoded = decodeURIComponent(text); } catch {}
    const signals = [/(?:union\s+select|select.+from|or\s+1=1|sleep\s*\()/u.test(decoded), /<\s*script|javascript:/u.test(decoded), /(?:\.\.\/|%2e%2e|%252e)/u.test(decoded)].filter(Boolean).length;
    if (level >= 12 && (count >= 8 || signals >= 2)) return { action: 'block', confidence: 0.95, reason: 'repeated-injection-and-high-severity' };
    if (signals > 0 || count >= 8 || level >= 10) return { action: 'alert', confidence: 0.68, reason: 'injection-shaped-request-needs-review' };
    return { action: 'record', confidence: 0.16, reason: 'no-material-injection-signal' };
  }
  if (MODULE_KEY === 'known-cve') {
    const cve = /cve[-_ ]?2021[-_ ]?44228|log4shell/u.test(text); const lookup = /jndi|ldap|rmi/u.test(text); const scanner = /scanner|exploit|payload/u.test(text);
    if (level >= 12 && (cve || lookup)) return { action: 'block', confidence: 0.98, reason: 'known-cve-lookup-high-severity' };
    if (cve || lookup || scanner || level >= 10) return { action: 'alert', confidence: 0.70, reason: 'known-vulnerability-signal-review' };
    return { action: 'record', confidence: 0.15, reason: 'no-known-cve-signal' };
  }
  if (MODULE_KEY === 'persistence') {
    const signal = /service|systemd|daemon|scheduled|task|cron|startup|autorun|run key/u.test(text);
    if (level >= 12) return { action: 'block', confidence: 0.93, reason: signal ? 'persistence-indicator-high-severity' : 'high-severity-persistence-rule' };
    if (level >= 10 || (signal && level >= 8)) return { action: 'alert', confidence: 0.69, reason: 'possible-persistence-needs-review' };
    return { action: 'record', confidence: 0.14, reason: 'below-persistence-threshold' };
  }
  if (MODULE_KEY === 'privilege') {
    const signal = /admin|sudo|root|privileg|elevat|domain admins/u.test(text);
    if (level >= 12) return { action: 'block', confidence: 0.95, reason: signal ? 'privileged-change-high-severity' : 'high-severity-privilege-rule' };
    if (level >= 10) return { action: 'alert', confidence: 0.70, reason: 'privilege-event-needs-review' };
    if (signal && level >= 8) return { action: 'alert', confidence: 0.55, reason: 'ambiguous-admin-signal' };
    return { action: 'record', confidence: 0.15, reason: 'below-privilege-threshold' };
  }
  if (MODULE_KEY === 'exfiltration') {
    const bytes = asNumber(data.bytes ?? data.bytes_sent ?? data.transferred_bytes); const destination = typeof data.dstip === 'string' || typeof data.destination === 'string'; const archive = /zip|archive|tar|backup|compressed/u.test(text);
    if (level >= 12 && bytes >= 100000000 && destination) return { action: 'block', confidence: 0.96, reason: archive ? 'large-archive-transfer-high-severity' : 'large-external-transfer-high-severity' };
    if (level >= 10 || (bytes >= 50000000 && destination)) return { action: 'alert', confidence: 0.70, reason: 'unusual-data-transfer-needs-review' };
    return { action: 'record', confidence: 0.15, reason: 'below-exfiltration-threshold' };
  }
  return { action: 'record', confidence: 0, reason: 'unknown-module' };
}
