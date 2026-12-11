// 9단계 입력 경계: 필요한 사건 필드만 읽고 나머지는 버립니다.
// 이 단계는 회수 제안만 만들며 실제 세션이나 기기 권한은 바꾸지 않습니다.
const WINDOW_MS = 10 * 60 * 1000;
const READ_LIMIT = 120;

function projectEvent(event) {
  return {
    at: event?.at,
    method: event?.method,
    identity: { sub: event?.identity?.sub }
  };
}

function findBurstSubject(events) {
  const timestampsBySubject = new Map();
  for (const event of events) {
    const subject = event?.identity?.sub;
    const at = event?.at;
    const timestamp = typeof at === 'string' ? Date.parse(at) : Number.NaN;
    if (event?.method !== 'GET' || typeof subject !== 'string' || subject.length === 0 || !Number.isFinite(timestamp)) continue;
    const timestamps = timestampsBySubject.get(subject) ?? [];
    timestamps.push(timestamp);
    timestampsBySubject.set(subject, timestamps);
  }

  let burstSubject = null;
  let earliestBurstAt = Number.POSITIVE_INFINITY;
  for (const [subject, timestamps] of timestampsBySubject) {
    timestamps.sort((left, right) => left - right);
    let first = 0;
    for (let last = 0; last < timestamps.length; last += 1) {
      while (timestamps[last] - timestamps[first] > WINDOW_MS) first += 1;
      if (last - first + 1 > READ_LIMIT && timestamps[last] < earliestBurstAt) {
        burstSubject = subject;
        earliestBurstAt = timestamps[last];
        break;
      }
    }
  }
  return burstSubject;
}

export function detect(events) {
  if (!Array.isArray(events)) throw new TypeError('invalid_detection_events');
  const projectedEvents = events.map(projectEvent);
  const subject = findBurstSubject(projectedEvents);
  if (subject !== null) {
    return { action: 'propose_revocation', reasonCode: 'burst_read', subject };
  }
  return { action: 'observe' };
}
