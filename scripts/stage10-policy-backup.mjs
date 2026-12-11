import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createPolicyBackup } from '../src/policy-backup.mjs';

const root = resolve(import.meta.dirname, '..');
const config = JSON.parse(await readFile(resolve(root, 'aleph.config.json'), 'utf8'));
if (![9, 10].includes(config.step)) throw new Error('SAFE_POLICY_BASELINE_REQUIRES_STAGE_9_OR_10');
const { RULE_IDS } = await import(pathToFileURL(resolve(root, 'src/decider.mjs')).href);
const policy = {
  sourceStep: 9,
  deciderRules: [...RULE_IDS],
  allowedRoutes: [...config.allowedRoutes],
  databasePolicy: {
    table: 'public.notes',
    rlsEnabled: true,
    dataApiStatus: 'API Disabled',
    customDataApiPermissions: true,
    policies: [
      { name: 'notes_select_own', command: 'SELECT', role: 'authenticated', using: '(auth.uid() = owner_id)', check: null },
      { name: 'notes_insert_own', command: 'INSERT', role: 'authenticated', using: null, check: '(auth.uid() = owner_id)' },
      { name: 'notes_update_own', command: 'UPDATE', role: 'authenticated', using: '(auth.uid() = owner_id)', check: '(auth.uid() = owner_id)' },
      { name: 'notes_delete_own', command: 'DELETE', role: 'authenticated', using: '(auth.uid() = owner_id)', check: null },
    ],
  },
};
const snapshot = createPolicyBackup(policy);
const output = resolve(root, 'backups/stage10-safe-policy.json');
await mkdir(resolve(root, 'backups'), { recursive: true });
await writeFile(output, JSON.stringify({ ...snapshot, capturedAt: new Date().toISOString(), sourceCommit: 'fda5930e3df0f026de2ce31c21064321f0bf1f78' }, null, 2) + '\n', 'utf8');
console.log('10단계 사전 안전 정책 사본 생성 · SHA-256 ' + snapshot.sha256 + ' · 경로 backups/stage10-safe-policy.json');
