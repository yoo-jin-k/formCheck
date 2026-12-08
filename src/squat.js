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

export function angleBetween(first, joint, last, width, height) {
  const upper = [(first.x - joint.x) * width, (first.y - joint.y) * height];
  const lower = [(last.x - joint.x) * width, (last.y - joint.y) * height];
  const length = Math.hypot(...upper) * Math.hypot(...lower);
  if (!length) return null;
  const cosine = (upper[0] * lower[0] + upper[1] * lower[1]) / length;
  return Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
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

const startDepth = 0.05;
const returnDepth = 0.035;
const requiredDepth = 0.11;
const minimumDuration = 0.4;

export function createRepetitionTracker(rule = {}) {
  const repetitions = [];
  const excluded = [];
  let standing = null;
  let attempt = null;
  let gap = null;
  let lastValid;
  function push({ time, angle, position, reason, recoverable }) {
    let completed;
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
    const allowedReturn = Math.max(returnDepth, (attempt?.depth ?? 0) * (rule.remainingDepth ?? 0));
    if (attempt && depth <= allowedReturn && (rule.canReturn?.(position, standing) ?? true)) {
      const descended = attempt.depth >= (rule.minimumDepth ?? requiredDepth) || rule.shallowCycle?.(attempt, standing);
      if (descended && time - attempt.start >= minimumDuration) {
        const { start, bottom, minimum, lowest, aligned } = attempt;
        const feedback = rule.depthLabel?.(lowest);
        const repetition = { start, bottom, minimum, end: time };
        if (rule.assess) repetition.assessment = rule.assess(lowest);
        if (feedback) repetition.feedback = aligned === false ? feedback + ' · 몸통과 다리 정렬 확인' : feedback;
        repetitions.push(repetition);
        completed = { ...repetition, depth: attempt.depth };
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
