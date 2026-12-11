export function applyXdrDenyRules(baseDecision, request, rules, nowMs = Date.now()) {
  const base = baseDecision && typeof baseDecision === 'object' ? baseDecision : { action: 'review' };
  if (!Array.isArray(rules) || !request || typeof request !== 'object') return base;
  const subjectType = typeof request.subjectType === 'string' ? request.subjectType : '';
  const subject = typeof request.subject === 'string' ? request.subject : '';
  const match = rules.find((rule) => rule && rule.action === 'deny' && rule.temporary === true && rule.subjectType === subjectType && rule.subject === subject && Number.isFinite(Date.parse(rule.expiresAt)) && Date.parse(rule.expiresAt) > nowMs);
  return match ? { ...base, action: 'block', reason: 'active-temporary-xdr-deny-rule', denyRuleId: String(match.evidenceAlertId ?? 'xdr-evidence'), expiresAt: match.expiresAt } : base;
}
