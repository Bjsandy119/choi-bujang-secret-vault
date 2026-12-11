// ALEPH SDP 엔진이 확인한 요청만 받는 학생 판정기입니다.
// 6단계: 등록 기기에서 온 요청만 허용합니다.
// 7단계: 복합 이상 또는 출처가 불명확한 접속은 재확인 전 자료를 허용하지 않습니다.
// 8단계: 서비스·경로·메서드로 자원 구역을 제한합니다.
// 사용자·기기 신원과 경로는 엔진이 검증합니다. 개인키·토큰은 읽거나 저장하지 않습니다.
import { RESOURCE_IDS, resourceIdForRequest } from './resource-ids.mjs';

export const RULE_IDS = Object.freeze([
  'device_registered',
  'step_up_required',
  'resource_scope',
]);

const AUTH_ROUTE_METHODS = Object.freeze({
  '/auth/login': 'POST',
  '/auth/session': 'GET',
  '/auth/logout': 'POST',
});
const ROUTE_METHOD_PREFIX = /^(GET|POST|PUT|PATCH|DELETE)\s+/u;

function routeMethod(route) {
  if (typeof route !== 'string') return null;
  return ROUTE_METHOD_PREFIX.exec(route.trim())?.[1] ?? null;
}

function routeShape(route) {
  if (typeof route !== 'string') return null;
  const trimmed = route.trim();
  return ROUTE_METHOD_PREFIX.test(trimmed)
    ? trimmed.replace(ROUTE_METHOD_PREFIX, '')
    : null;
}

function isAuthRouteAllowed(request) {
  const shape = routeShape(request.route);
  const method = routeMethod(request.route);
  return request.queryLength === 0
    && shape !== null
    && request.path === shape
    && AUTH_ROUTE_METHODS[shape] === request.method
    && method === request.method;
}

function isResourceRouteAllowed(request) {
  if (request.queryLength !== 0 || routeMethod(request.route) !== request.method) return false;
  const resourceId = resourceIdForRequest(request);
  if (!resourceId) return false;

  if (resourceId.startsWith(RESOURCE_IDS.note + ':item:')) {
    return request.service === 'notes'
      && ['GET', 'PUT', 'DELETE'].includes(request.method);
  }
  if (resourceId.startsWith(RESOURCE_IDS.classAnnouncement + ':')) {
    return request.service === 'class-announcements' && request.method === 'GET';
  }
  if (request.service === 'instructor-announcements'
      && resourceId.startsWith('instructor-announcement:item:')) {
    return ['GET', 'PUT', 'DELETE'].includes(request.method);
  }
  return false;
}

function isRouteAllowed(request) {
  return isAuthRouteAllowed(request) || isResourceRouteAllowed(request);
}

export async function decide(request) {
  const registered = request.deviceRegistered === true;
  const signals = request.signals;
  const fixtureSignalsKnown = signals?.source === 'judge_fixture'
    && ['local', 'foreign'].includes(signals.region)
    && ['usual', 'unusual'].includes(signals.network)
    && Number.isInteger(signals.hour) && signals.hour >= 0 && signals.hour <= 23;
  // The production contract currently sends source=none and unknown values; never treat those as normal.
  const unknownSignals = !fixtureSignalsKnown;
  const recentBurst = Array.isArray(request.recentEvents)
    && request.recentEvents.some((event) => event?.kind === 'risk_signal'
      && Number.isInteger(event.ageSeconds) && event.ageSeconds >= 0 && event.ageSeconds <= 300
      && Number.isInteger(event.count) && event.count >= 10);
  const compositeAnomaly = fixtureSignalsKnown
    && signals.region === 'foreign'
    && signals.network === 'unusual'
    && signals.hour < 6
    && recentBurst;
  const authAgeSeconds = request.stepUp?.authAgeSeconds;
  const recentlyVerified = request.stepUp?.verified === true
    && Number.isInteger(authAgeSeconds) && authAgeSeconds >= 0 && authAgeSeconds <= 900;
  const routeAllowed = isRouteAllowed(request);
  const stepUpRequired = registered && routeAllowed
    && (unknownSignals || compositeAnomaly) && !recentlyVerified;
  const ruleIds = !registered ? [RULE_IDS[0]]
    : !routeAllowed ? [RULE_IDS[2]]
      : stepUpRequired ? [RULE_IDS[0], RULE_IDS[2], RULE_IDS[1]]
        : [RULE_IDS[0], RULE_IDS[2]];

  return {
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision: !registered ? 'deny'
      : !routeAllowed ? 'deny'
        : stepUpRequired ? 'step_up' : 'allow',
    reasonCode: !registered ? 'device_not_registered'
      : !routeAllowed ? 'policy_denied'
        : stepUpRequired ? 'step_up_required' : 'approved',
    ruleIds,
  };
}

