import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const SECRET = /(password|passwd|token|secret|api[_-]?key|authorization)(\s*[:=]\s*|\s+)(?:bearer\s+)?[^\s,;]+/giu;
const LONG_TOKEN = /\b[A-Za-z0-9+/_=-]{32,}\b/gu;
function safeString(value, limit = 180) { return String(value ?? '').replace(/[\r\n\t]+/gu, ' ').replace(SECRET, (_all, key) => key + '=[REDACTED]').replace(LONG_TOKEN, '[REDACTED]').slice(0, limit); }
function pick(...values) { return values.find((value) => typeof value === 'string' && value.trim()) ?? ''; }
export function extractSafeAlerts(fixture) {
  if (!fixture || !Array.isArray(fixture.alerts)) throw new Error('fixture.alerts 형식이 아닙니다');
  return fixture.alerts.map((alert, index) => ({ timestamp: safeString(alert?.timestamp ?? alert?.['@timestamp'] ?? 'unknown', 48), sourceAddress: safeString(pick(alert?.data?.srcip, alert?.data?.source_ip, alert?.agent?.ip), 64) || 'unknown', account: safeString(pick(alert?.data?.srcuser, alert?.data?.user, alert?.data?.account), 64) || 'unknown', ruleLevel: Number.isFinite(Number(alert?.rule?.level)) ? Number(alert.rule.level) : 0, description: safeString(alert?.rule?.description ?? '', 180), alertId: safeString(typeof alert?.id === 'string' ? alert.id : String(index + 1), 80) }));
}
export async function readAlerts(moduleKey, root = process.cwd()) { const fixture = JSON.parse(await readFile(join(root, 'xdr', 'fixtures', moduleKey + '.json'), 'utf8')); return extractSafeAlerts(fixture); }
const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) { const key = process.argv[2]; if (!key) { console.error('moduleKey 가 필요합니다'); process.exitCode = 1; } else { const rows = await readAlerts(key); for (const row of rows) console.log(JSON.stringify(row)); } }
