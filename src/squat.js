// 몸통 높이 대비 골반에서 발목까지 높이가 이보다 짧으면 다리를 잘못 짐작한 것으로 봅니다.
// 시험 영상 대부분은 깊이 앉아도 0.5를 넘었습니다. 낮은 곳에서 찍어 더 짧게 보이는 영상에서는 짐작하지 않고 보류합니다.
const minimumLegRatio = .4;

// MediaPipe 좌표는 영상 너비와 높이로 각각 정규화됩니다.
export function jointVisible(point) {
  return jointShown(point, 0.65);
}

// 관절이 화면 안에 있고 모델의 확신이 minimum 이상인지 봅니다.
function jointShown(point, minimum) {
  return point && point.visibility >= minimum &&
    point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
}

// 필요한 관절이 모두 보이는 쪽 중 더 잘 보이는 쪽을 고릅니다.
// 원판에 자주 가려지는 관절은 minimums에 같은 순서로 더 낮은 기준을 줄 수 있습니다. 비워 두면 보통 기준을 씁니다.
export function mostVisibleSide(pose, indices, minimums = []) {
  const sides = indices.map(side => side.map(index => pose?.[index]))
    .filter(points => points.every((point, index) => jointShown(point, minimums[index] ?? 0.65)));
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

// 헐렁한 바지나 랙 받침에 다리가 가려졌을 때 쓰는 다리 위치입니다. 모델이 짐작한 무릎과 발목이라 움직임을 이어 볼 때만 씁니다.
// 어깨와 골반은 뚜렷해야 하고, 짐작한 다리가 화면 안에서 골반, 발목 순서로 놓여 있어야 합니다.
export function estimatedLeg(pose) {
  return [[11, 23, 25, 27], [12, 24, 26, 28]]
    .map(indices => indices.map(index => pose[index]))
    .filter(([shoulder, hip, knee, ankle]) => jointVisible(shoulder) && jointVisible(hip) &&
      [knee, ankle].every(point => point && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1) &&
      ankle.y > knee.y && ankle.y - hip.y >= (hip.y - shoulder.y) * minimumLegRatio)
    .sort((first, second) => second[2].visibility - first[2].visibility)[0];
}

// 골반에서 발목까지의 높이 중 허벅지가 차지하는 비율입니다. 서면 약 0.5이고 앉을수록 0에 가까워집니다.
// 걸어서 카메라와의 거리가 바뀌면 허벅지와 정강이가 같은 비율로 커지고 작아져 이 값은 거의 변하지 않습니다.
export function thighRatio(pose) {
  const ratios = [[23, 25, 27], [24, 26, 28]]
    .map(indices => indices.map(index => pose[index]))
    .filter(([hip, knee, ankle]) => [hip, knee, ankle].every(jointVisible) && ankle.y > hip.y)
    .map(([hip, knee, ankle]) => (knee.y - hip.y) / (ankle.y - hip.y));
  return ratios.length ? ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length : null;
}

// 양 무릎의 높이 차이를 어깨에서 발목까지 길이로 나눈 값입니다. 한쪽 무릎이라도 안 보이면 null입니다.
// 높이만 비교하므로 정면, 측면, 비스듬한 각도에서 같은 기준을 쓸 수 있습니다.
export function kneeHeightGap(pose, span) {
  const [left, right] = [pose[25], pose[26]];
  return jointVisible(left) && jointVisible(right) ? Math.abs(left.y - right.y) / span : null;
}

// 깊이는 기준 자세의 관절 간 길이로 정규화합니다. 진입과 복귀 기준을 달리해 경계에서 상태가 반복 전환되는 것을 줄입니다. 시간 단위는 초입니다.
const startDepth = 0.05;
const returnDepth = 0.035;
const requiredDepth = 0.11;
const minimumDuration = 0.4;
// 다른 운동의 자세가 이 시간(초)만큼 이어져야 그 운동으로 봅니다. 관절이 한두 프레임 튀는 것은 무시합니다.
const mistakenSeconds = 0.15;

// 선 자세보다 허벅지 비율이 이만큼 줄어야 앉은 것으로 봅니다. 걸을 때의 골반 움직임을 반복으로 세지 않게 합니다.
// 실제 영상의 얕은 스쿼트는 0.06 이상 줄었습니다.
const foldedThigh = .04;
// 무릎이 이 각도(도)보다 덜 굽었고 허벅지 비율도 조금만 줄었으면 걷거나 자리를 옮긴 것으로 봅니다.
// 시험 영상에서 바를 메고 걸을 때는 163도 이상, 가장 얕은 스쿼트는 154도까지 굽었습니다.
// 정면에서는 굽힌 무릎도 펴져 보일 수 있어, 허벅지 비율이 충분히 줄었으면 각도와 관계없이 셉니다.
const straightKnee = 158;
const clearlyFoldedThigh = .1;
// 허벅지 비율이 선 자세와 이만큼 가까우면 다시 일어선 것으로 봅니다.
const unfoldedThigh = .03;
// 준비 자세와 같은 기준으로, 기준 길이의 3.5% 이내에서 반 초간 멈췄을 때만 위치를 갱신합니다.
const settleRange = .035;
const settleSeconds = .5;

// 운동 규칙에 따라 기준 자세, 진행 중인 시도, 복귀를 추적합니다. 영상과 실시간에서 같은 집계기를 사용합니다.
export function createRepetitionTracker(rule = {}) {
  const repetitions = [];
  const excluded = [];
  let standing = null;
  let attempt = null;
  let gap = null;
  let lastValid;

  // 다른 운동의 자세가 이어졌는지 확인합니다. rule.mistaken은 다른 운동이면 이유 코드, 아니면 null,
  // 관절이 안 보여 모르면 undefined를 돌려줍니다. 모르는 프레임은 앞선 판단을 바꾸지 않습니다.
  function checkMistaken(position, time) {
    const reason = rule.mistaken?.(position);
    if (reason === null) attempt.mistakenSince = undefined;
    if (!reason) return;
    attempt.mistakenSince ??= time;
    if (time - attempt.mistakenSince >= mistakenSeconds) attempt.mistaken = reason;
  }

  // 영상과 실시간 모두 같은 시도의 기준 자세와 굽힘을 비교합니다.
  // 허벅지 비율이 없는 운동이나 측정 구간은 기존 깊이 판정을 유지합니다.
  function squatted() {
    if (standing?.thighRatio == null || attempt?.lowestThigh == null) return true;
    const folded = standing.thighRatio - attempt.lowestThigh;
    return folded >= foldedThigh && (folded >= clearlyFoldedThigh || attempt.lowestKnee <= straightKnee);
  }

  function push(frame) {
    const completed = advance(frame);
    if (!attempt) return completed;
    const { position, angle, time } = frame;
    const thigh = position?.thighRatio;
    if (thigh == null || angle === null) {
      attempt.settledFrom = undefined;
      return completed;
    }
    attempt.lowestThigh = Math.min(attempt.lowestThigh ?? thigh, thigh);
    attempt.lowestKnee = Math.min(attempt.lowestKnee ?? angle, angle);

    // 이동 후 골반 높이가 달라졌다면 다시 서서 0.5초 멈춘 자세를 새 기준으로 삼습니다.
    // 가려진 다리의 추정 위치로는 기준을 바꾸지 않습니다.
    if (position.legEstimated || angle < 145 || standing.thighRatio == null ||
        standing.thighRatio - thigh >= unfoldedThigh) {
      attempt.settledFrom = undefined;
      return completed;
    }
    const from = attempt.settledFrom;
    if (!from || Math.abs(position.hipY - from.position.hipY) > position.span * settleRange) {
      attempt.settledFrom = frame;
    } else if (time - from.time >= settleSeconds) {
      return settle(frame);
    }
    return completed;
  }

  function advance({ time, angle, position, reason, recoverable }) {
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
    // 짐작한 다리로 잰 각도는 최소 각도로 남기지 않습니다.
    const measuredAngle = position.legEstimated ? null : angle;
    const observedAngle = rule.frontAngle ? rule.frontAngle(position, standing) : measuredAngle;
    const observation = { ...position, angle: observedAngle };
    const depth = (position.hipY - standing.hipY) / standing.span;
    // 시작 자세의 허용 범위로 복귀하고 최소 동작 조건을 충족한 시점에만 완료 반복을 기록합니다.
    const allowedReturn = Math.max(returnDepth, (attempt?.depth ?? 0) * (rule.remainingDepth ?? 0));
    if (attempt && depth <= allowedReturn && (rule.canReturn?.(position, standing) ?? true)) {
      const descended = attempt.depth >= (rule.minimumDepth ?? requiredDepth) || rule.shallowCycle?.(attempt, standing);
      if (attempt.mistaken) {
        excluded.push({ start: attempt.start, end: time, reason: attempt.mistaken });
      } else if (descended && time - attempt.start >= (rule.minimumDuration ?? minimumDuration) && squatted()) {
        const { start, bottom, minimum, lowest, aligned } = attempt;
        // 최저점에서 다리가 가려졌으면 무릎 각도와 깊이 평가는 알 수 없으므로 뺍니다.
        const hidden = Boolean(lowest.legEstimated);
        const feedback = hidden && rule.depthLabel ? '다리가 가려져 깊이는 판단하지 않음' : rule.depthLabel?.(lowest);
        // depth는 기준 자세 대비 최대 이동량(기준 자세 길이로 정규화)이고, 상체 기울기는 최대 깊이 프레임에서 잽니다.
        const repetition = { start, bottom, minimum: hidden ? null : minimum, end: time, depth: attempt.depth };
        if (lowest.torsoLean !== undefined) repetition.torsoLean = lowest.torsoLean;
        if (rule.assess && !hidden) repetition.assessment = rule.assess(lowest);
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
        // 발 위치로 시작을 정하는 운동(런지, 카프 레이즈)은 발이 기준 자리에 있을 때만 기준을 옮깁니다.
        // 골반이 아직 내려가지 않은 채 발을 떼는 순간을 기준으로 삼으면, 원래 자리로 돌아와도 복귀로 보지 않았습니다.
        const feetInPlace = !rule.canStart || (rule.canReturn?.(position, standing) ?? true);
        if (position.ready !== false && feetInPlace) {
          if (depth <= 0) standing = { ...position, time };
          else if (depth <= returnDepth) standing.time = time;
        }
      }
      return completed;
    }

    // 현재 깊이, 최소 관절각, 최대 깊이 시각을 따로 유지합니다. 최소 각도와 최대 깊이의 프레임은 다를 수 있습니다.
    attempt.currentDepth = depth;
    checkMistaken(position, time);
    if (observedAngle !== null) {
      attempt.minimum = attempt.minimum === null ? observedAngle : Math.min(attempt.minimum, observedAngle);
    }
    if (position.aligned === false) attempt.aligned = false;
    // 바닥에서 오래 머무는 운동은 가장 깊은 순간이 아니라 마지막으로 최저점 근처에 있던 시각을 남깁니다.
    if (rule.bottomTolerance && depth >= attempt.depth - rule.bottomTolerance) attempt.bottom = time;
    if (depth > attempt.depth) {
      attempt.depth = depth;
      attempt.bottom = time;
      attempt.lowest = observation;
    }
    return completed;
  }

  // 일어선 프레임을 새 기준으로 삼습니다. 서 있는 위치가 바뀌어 예전 골반 높이로 돌아오지 못할 때 씁니다.
  // 그 사이 충분히 앉았다 일어났으면, 새 기준에서 다시 잰 깊이로 반복을 완료합니다.
  function settle({ time, position }) {
    const previous = standing;
    const settled = attempt;
    const bent = squatted();
    standing = { ...position, time };
    attempt = null;
    if (!settled) return undefined;
    if (settled.mistaken) {
      excluded.push({ start: settled.start, end: time, reason: settled.mistaken });
      return undefined;
    }
    const depth = settled.depth - (position.hipY - previous.hipY) / previous.span;
    if (!bent || depth < (rule.minimumDepth ?? requiredDepth) || time - settled.start < (rule.minimumDuration ?? minimumDuration)) return undefined;
    const minimum = settled.lowest.legEstimated ? null : settled.minimum;
    const repetition = { start: settled.start, bottom: settled.bottom, minimum, end: time, depth };
    if (settled.lowest.torsoLean !== undefined) repetition.torsoLean = settled.lowest.torsoLean;
    repetitions.push(repetition);
    return repetition;
  }

  return {
    push, settle, squatted, currentDepth: () => attempt?.currentDepth, baseline: () => standing,
    // 진행 중인 동작이 다른 운동으로 보이면 그 이유 코드입니다.
    mistaken: () => attempt?.mistaken,
    result: () => ({ repetitions, excluded }),
  };
}

export function summarize(frames, rule = {}) {
  const tracker = createRepetitionTracker(rule);
  // 영상에서 새 기준이 필요할 때만 실시간과 같은 시간(초)과 몸통 대비 이동 범위로 정지를 확인합니다.
  let ready;
  for (const frame of frames) {
    if (rule.requireStableVideoStart && !tracker.baseline()) {
      const { position, time } = frame;
      if (!position?.ready) {
        ready = undefined;
        if (position) continue;
      } else {
        if (!ready || Math.abs(position.hipY - ready.position.hipY) > position.span * rule.stillRange) ready = frame;
        if (time - ready.time < (rule.videoReadySeconds?.(position) ?? rule.readySeconds)) continue;
        ready = undefined;
      }
    }
    tracker.push(frame);
  }
  return tracker.result();
}
