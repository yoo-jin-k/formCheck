// MediaPipe 좌표는 영상 너비와 높이로 각각 정규화됩니다.
export function jointVisible(point) {
  return point && point.visibility >= 0.65 &&
    point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
}

export function mostVisibleSide(pose, indices) {
  const sides = indices.map(side => side.map(index => pose?.[index]))
    .filter(points => points.every(jointVisible));
  const score = points => Math.min(...points.map(point => point.visibility));
  return sides.sort((first, second) => score(second) - score(first))[0];
}

// 정규화된 좌표를 픽셀 비율로 복원해 영상의 가로세로 비율이 각도를 왜곡하지 않게 합니다.
export function angleBetween(first, joint, last, width, height) {
  const upper = [(first.x - joint.x) * width, (first.y - joint.y) * height];
  const lower = [(last.x - joint.x) * width, (last.y - joint.y) * height];
  const length = Math.hypot(...upper) * Math.hypot(...lower);
  if (!length) return null;
  const cosine = (upper[0] * lower[0] + upper[1] * lower[1]) / length;
  return Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
}

// 어깨에서 엉덩이로 이은 선이 수직선에서 기운 각도(도)입니다. 0은 상체가 곧게 선 상태입니다.
// 측면 영상의 픽셀 비율로 계산하며, 앞뒤 어느 쪽으로 기울었는지는 구분하지 않습니다.
export function torsoLean(shoulder, hip, width, height) {
  const horizontal = Math.abs(shoulder.x - hip.x) * width;
  const vertical = (hip.y - shoulder.y) * height;
  if (!horizontal && !vertical) return null;
  return Math.atan2(horizontal, vertical) * 180 / Math.PI;
}

export function kneeAngle(pose, width, height) {
  const side = mostVisibleSide(pose, [[23, 25, 27], [24, 26, 28]]);
  return side ? angleBetween(...side, width, height) : null;
}

export function squatPosition(pose) {
  const sides = [[11, 23, 27], [12, 24, 28]]
    .map(indices => indices.map(index => pose[index]))
    .filter(points => points.every(jointVisible));
  if (!sides.length) return null;

  const hipY = sides.reduce((sum, [, hip]) => sum + hip.y, 0) / sides.length;
  const span = sides.reduce((sum, [shoulder, , ankle]) => sum + ankle.y - shoulder.y, 0) / sides.length;
  return span > 0 ? { hipY, span } : null;
}

// 깊이는 기준 자세의 관절 간 길이로 정규화합니다. 진입과 복귀 기준을 달리해 경계에서 상태가 반복 전환되는 것을 줄입니다. 시간 단위는 초입니다.
const startDepth = 0.05;
const returnDepth = 0.035;
const requiredDepth = 0.11;
const minimumDuration = 0.4;

// 운동 규칙에 따라 기준 자세, 진행 중인 시도, 복귀를 추적합니다. 영상과 실시간에서 같은 집계기를 사용합니다.
export function createRepetitionTracker(rule = {}) {
  const repetitions = [];
  const excluded = [];
  let standing = null;
  let attempt = null;
  let gap = null;
  let lastValid;
  function push({ time, angle, position, reason, recoverable }) {
    let completed;
    // 측정할 수 없는 구간을 기록합니다. 운동 규칙이 연속성을 허용하는 짧은 누락만 기존 시도를 보존합니다.
    if (angle === null || !position) {
      if (!recoverable || !lastValid || time - lastValid.time >= (rule.maxGap ?? 0)) {
        standing = null;
        attempt = null;
      }
      if (!gap || gap.reason !== reason) {
        gap = { start: time, end: time, reason };
        excluded.push(gap);
      }
      gap.end = time;
      return completed;
    }

    if (gap && standing && (time - lastValid.time > (rule.maxGap ?? 0) ||
        (rule.canReconnect && !rule.canReconnect(lastValid.position, position, standing)))) {
      standing = null;
      attempt = null;
    }
    gap = null;
    lastValid = { time, position };
    if (!standing) {
      if (position.ready === false) return completed;
      standing = { ...position, time };
    }
    const observedAngle = rule.frontAngle ? rule.frontAngle(position, standing) : angle;
    const observation = { ...position, angle: observedAngle };
    const depth = (position.hipY - standing.hipY) / standing.span;
    // 시작 자세의 허용 범위로 복귀하고 최소 동작 조건을 충족한 시점에만 완료 반복을 기록합니다.
    const allowedReturn = Math.max(returnDepth, (attempt?.depth ?? 0) * (rule.remainingDepth ?? 0));
    if (attempt && depth <= allowedReturn && (rule.canReturn?.(position, standing) ?? true)) {
      const descended = attempt.depth >= (rule.minimumDepth ?? requiredDepth) || rule.shallowCycle?.(attempt, standing);
      if (descended && time - attempt.start >= minimumDuration) {
        const { start, bottom, minimum, lowest, aligned } = attempt;
        const feedback = rule.depthLabel?.(lowest);
        // depth는 기준 자세 대비 최대 이동량(기준 자세 길이로 정규화)이고, 상체 기울기는 최대 깊이 프레임에서 잽니다.
        const repetition = { start, bottom, minimum, end: time, depth: attempt.depth };
        if (lowest.torsoLean !== undefined) repetition.torsoLean = lowest.torsoLean;
        if (rule.assess) repetition.assessment = rule.assess(lowest);
        if (feedback) repetition.feedback = aligned === false ? feedback + ' · 몸통과 다리 정렬 확인' : feedback;
        repetitions.push(repetition);
        completed = repetition;
        if (rule.remainingDepth) {
          standing = { ...position, time };
          attempt = null;
          return completed;
        }
      }
      attempt = null;
    }
    if (!attempt) {
      if (depth >= startDepth && (rule.canStart?.(position, standing) ?? true)) {
        attempt = {
          start: standing.time, bottom: time, depth, currentDepth: depth, minimum: observedAngle,
          lowest: observation, aligned: position.aligned,
        };
      } else {
        // 서 있는 프레임의 높이와 직전 시각을 유지해 준비 시간이 반복에 포함되지 않게 합니다.
        if (position.ready !== false) {
          if (depth <= 0) standing = { ...position, time };
          else if (depth <= returnDepth) standing.time = time;
        }
      }
      return completed;
    }

    // 현재 깊이, 최소 관절각, 최대 깊이 시각을 따로 유지합니다. 최소 각도와 최대 깊이의 프레임은 다를 수 있습니다.
    attempt.currentDepth = depth;
    if (observedAngle !== null) {
      attempt.minimum = attempt.minimum === null ? observedAngle : Math.min(attempt.minimum, observedAngle);
    }
    if (position.aligned === false) attempt.aligned = false;
    if (depth > attempt.depth) {
      attempt.depth = depth;
      attempt.bottom = time;
      attempt.lowest = observation;
    }
    return completed;
  }
  return { push, currentDepth: () => attempt?.currentDepth, result: () => ({ repetitions, excluded }) };
}

export function summarize(frames, rule = {}) {
  const tracker = createRepetitionTracker(rule);
  for (const frame of frames) tracker.push(frame);
  return tracker.result();
}
