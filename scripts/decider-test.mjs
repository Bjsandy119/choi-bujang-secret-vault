import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixtureRequests } from './fixture-7.mjs';
import { resourceIdForRequest } from '../src/resource-ids.mjs';

const RESPONSE_KEYS = 'decision,reasonCode,requestId,ruleIds,schema';

function validResponse(request, response, ruleIds) {
  return response && typeof response === 'object' && !Array.isArray(response)
    && Object.keys(response).sort().join(',') === RESPONSE_KEYS
    && response.schema === 'aleph.decision.v1'
    && response.requestId === request.requestId
    && ['allow', 'deny', 'step_up'].includes(response.decision)
    && typeof response.reasonCode === 'string'
    && /^[a-z][a-z0-9_]{0,63}$/u.test(response.reasonCode)
    && Array.isArray(response.ruleIds) && response.ruleIds.length > 0
    && response.ruleIds.every(id => ruleIds.includes(id));
}

function scenario(base, overrides) {
  return { ...base, ...overrides, requestId: randomUUID() };
}

// Local practice only. The class engine and the server judge validate live requests separately.
export async function checkDecider({ decide, ruleIds }) {
  if (typeof decide !== 'function' || !Array.isArray(ruleIds)
      || !ruleIds.includes('device_registered')) {
    throw new Error('6단계 device_registered 규칙을 먼저 구현하고 RULE_IDS에 적어 주세요.');
  }
  const { normal, suspicious } = fixtureRequests();
  const checks = [
    { name: '등록 기기의 정상 메모 요청', request: normal, decision: 'allow' },
    { name: '미등록 기기의 가상 요청', request: scenario(normal, {
      deviceRegistered: false,
    }), decision: 'deny', reasonCode: 'device_not_registered' },
  ];
  if (ruleIds.includes('step_up_required')) {
    checks.push(
      { name: '복합 이상 접속', request: suspicious, decision: 'step_up',
        reasonCode: 'step_up_required' },
      { name: '다시 확인한 복합 이상 접속', request: scenario(suspicious, {
        stepUp: { verified: true, authAgeSeconds: 60 },
      }), decision: 'allow' },
      { name: '출처 불명 신호', request: scenario(normal, {
        signals: { source: 'none', region: 'unknown', network: 'unknown', hour: null },
      }), decision: 'step_up', reasonCode: 'step_up_required' },
    );
  }
  if (ruleIds.includes('resource_scope')) {
    const announcementCollection = scenario(normal, {
      service: 'class-announcements', method: 'GET', path: '/class-announcements',
      route: 'GET /class-announcements',
    });
    const announcementItem = scenario(normal, {
      service: 'class-announcements', method: 'GET', path: '/class-announcements/notice-1',
      route: 'GET /class-announcements/:id',
    });
    const noteList = scenario(normal, {
      method: 'GET', path: '/notes', route: 'GET /notes',
    });
    const nonUuidNote = scenario(normal, {
      method: 'GET', path: '/notes/not-a-uuid', route: 'GET /notes/:id',
    });
    const unknownExportRoute = scenario(normal, {
      method: 'GET', path: '/notes/demo/export', route: 'GET /notes/:id/export',
    });
    const instructorMaterial = scenario(normal, {
      service: 'instructor-materials', method: 'GET', path: '/instructor-materials/lesson-1',
      route: 'GET /instructor-materials/:id',
    });
    const querySelectedFeature = scenario(normal, {
      method: 'GET', path: '/notes/demo', route: 'GET /notes/:id',
      queryLength: 3, querySha256: '0'.repeat(64),
    });
    const methodMismatch = scenario(normal, {
      method: 'PUT', path: '/notes/demo', route: 'GET /notes/:id',
    });
    const wrongService = scenario(normal, {
      service: 'notes', method: 'GET', path: '/class-announcements/notice-1',
      route: 'GET /class-announcements/:id',
    });
    if (resourceIdForRequest(normal) !== 'student-note:item:demo'
        || resourceIdForRequest(announcementCollection) !== 'class-announcement:collection'
        || resourceIdForRequest(wrongService) !== null) {
      throw new Error('자원 ID가 서비스·경로 모양에 맞게 분리되지 않았습니다.');
    }
    checks.push(
      { name: '공지 모음 조회', request: announcementCollection, decision: 'allow' },
      { name: '공지 단건 조회', request: announcementItem, decision: 'allow' },
      { name: '메모 목록 거부', request: noteList, decision: 'deny', reasonCode: 'policy_denied' },
      { name: 'UUID 형식이 아닌 메모 ID 허용', request: nonUuidNote, decision: 'allow' },
      { name: '기능 경로 거부', request: unknownExportRoute, decision: 'deny', reasonCode: 'policy_denied' },
      { name: '강사 자료 거부', request: instructorMaterial, decision: 'deny', reasonCode: 'policy_denied' },
      { name: '쿼리 선택 거부', request: querySelectedFeature, decision: 'deny', reasonCode: 'policy_denied' },
      { name: '메서드 불일치 거부', request: methodMismatch, decision: 'deny', reasonCode: 'policy_denied' },
      { name: '서비스 불일치 거부', request: wrongService, decision: 'deny', reasonCode: 'policy_denied' },
      ...['POST', 'PUT', 'PATCH', 'DELETE'].map(method => {
        const route = method + ' /class-announcements/:id';
        return { name: '공지 쓰기 거부 · ' + method,
          request: scenario(normal, { service: 'class-announcements', method,
            path: '/class-announcements/notice-1', route }),
          decision: 'deny', reasonCode: 'policy_denied' };
      }),
    );
  }
  const results = [];
  for (const item of checks) {
    const response = await decide(item.request);
    const valid = validResponse(item.request, response, ruleIds)
      && response.decision === item.decision
      && (!item.reasonCode || response.reasonCode === item.reasonCode);
    results.push({ name: item.name, passed: valid });
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { decide, RULE_IDS } = await import('../src/decider.mjs');
    const results = await checkDecider({ decide, ruleIds: RULE_IDS });
    for (const item of results) {
      process.stdout.write((item.passed ? '통과' : '확인 필요') + ' · ' + item.name + String.fromCharCode(10));
    }
    process.stdout.write('이 명령은 가상 요청으로 연습하며 심판 통과 증거가 아닙니다.' + String.fromCharCode(10));
    if (results.some(item => !item.passed)) process.exitCode = 1;
  } catch (error) {
    process.stderr.write('판정기 연습 첫 오류: ' + error.message + String.fromCharCode(10));
    process.exitCode = 1;
  }
}

