// 9단계 입력 경계: 필요한 사건 필드만 읽고 나머지는 버립니다.
// 이 단계는 탐지만 준비하며 실제 세션이나 기기 권한은 바꾸지 않습니다.
function projectEvent(event) {
  return {
    at: event?.at,
    method: event?.method,
    identity: { sub: event?.identity?.sub }
  };
}

export function detect(events) {
  if (!Array.isArray(events)) throw new TypeError('invalid_detection_events');
  const projectedEvents = events.map(projectEvent);
  // 다음 제작 단계에서 projectedEvents만 기준으로 탐지합니다.
  void projectedEvents;
  return { action: 'observe' };
}
