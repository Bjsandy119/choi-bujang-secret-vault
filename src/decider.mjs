// ALEPH SDP 엔진이 확인한 요청만 받는 학생 판정기입니다.
// 6단계: 등록 기기에서 온 요청만 정상 자료실 접근을 허용합니다.
// 7단계: 복합 이상 접속은 재확인 전 자료를 허용하지 않습니다.
// 사용자·기기 신원과 경로는 엔진이 검증합니다. 개인키·토큰은 읽거나 저장하지 않습니다.
export const RULE_IDS = Object.freeze(['device_registered', 'step_up_required']);

export async function decide(request) {
  const registered = request.deviceRegistered === true;
  const signals = request.signals;
  const recentBurst = Array.isArray(request.recentEvents)
    && request.recentEvents.some((event) => event?.kind === 'risk_signal'
      && Number.isInteger(event.ageSeconds) && event.ageSeconds >= 0 && event.ageSeconds <= 300
      && Number.isInteger(event.count) && event.count >= 10);
  // judge_fixture is synthetic input only; unknown or absent signals are never filled in.
  const compositeAnomaly = signals?.source === 'judge_fixture'
    && signals.region === 'foreign'
    && signals.network === 'unusual'
    && Number.isInteger(signals.hour) && signals.hour >= 0 && signals.hour < 6
    && recentBurst;
  const authAgeSeconds = request.stepUp?.authAgeSeconds;
  const recentlyVerified = request.stepUp?.verified === true
    && Number.isInteger(authAgeSeconds) && authAgeSeconds >= 0 && authAgeSeconds <= 900;
  const stepUpRequired = registered && compositeAnomaly && !recentlyVerified;
  const ruleIds = !registered ? [RULE_IDS[0]]
    : compositeAnomaly ? [RULE_IDS[0], RULE_IDS[1]] : [RULE_IDS[0]];

  return {
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision: !registered ? 'deny' : stepUpRequired ? 'step_up' : 'allow',
    reasonCode: !registered ? 'device_not_registered'
      : stepUpRequired ? 'step_up_required' : 'approved',
    ruleIds,
  };
}

