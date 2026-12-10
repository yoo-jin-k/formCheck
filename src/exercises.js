import { angleBetween, jointVisible, mostVisibleSide, squatPosition, torsoLean } from './squat.js';

const names = {
  squat: {
    angleLabel: '무릎',
    guide: '카메라를 고정하고 측면에서 전신을 촬영하세요. 서 있는 자세부터 담아주세요.',
  },
  pushup: {
    angleLabel: '팔꿈치',
    guide: '측면에서 손과 발까지 촬영하세요. 팔을 편 하이 플랭크 자세부터 담아주세요.',
  },
  lunge: {
    angleLabel: '앞다리 무릎',
    guide: '측면에서 양발과 무릎을 모두 촬영하세요. 두 발을 나란히 두고 앞으로 내딛었다가 돌아오세요.',
  },
};

// 엉덩이와 무릎의 영상상 상대 높이로 스쿼트 깊이를 평가합니다.
// 상체 기울기는 어깨와 엉덩이가 모두 보이는 쪽에서 재고, 보이지 않으면 null로 둡니다.
function squatDepth(pose, width, height, angle) {
  const position = squatPosition(pose);
  const points = mostVisibleSide(pose, [[23, 25], [24, 26]]);
  if (!position || !points) return null;
  const [hip, knee] = points;
  const torso = mostVisibleSide(pose, [[11, 23], [12, 24]]);
  return {
    ...position, angle, depthValue: hip.y - knee.y,
    torsoLean: torso ? torsoLean(torso[0], torso[1], width, height) : null,
  };
}

// 팔꿈치 굽힘과 몸통 및 다리 정렬을 측정해 푸시업의 하강과 복귀에 사용합니다.
function pushupDepth(pose, width, height) {
  const points = mostVisibleSide(pose, [[11, 13, 15, 23, 25, 27], [12, 14, 16, 24, 26, 28]]);
  if (!points) return null;
  const [shoulder, elbow, wrist, hip, knee, ankle] = points;
  const angle = angleBetween(shoulder, elbow, wrist, width, height);
  const body = angleBetween(shoulder, hip, ankle, width, height);
  const leg = angleBetween(hip, knee, ankle, width, height);
  const span = wrist.y - shoulder.y;
  if (angle === null || body === null || leg === null) return null;
  return {
    hipY: shoulder.y - wrist.y,
    span,
    angle,
    depthValue: angle,
    ready: span > 0 && angle >= 150 && body >= 150 && leg >= 150,
    aligned: body >= 150 && leg >= 150,
  };
}

// 양쪽 발목과 골반의 위치를 유지해 내디딤과 원래 자세로의 복귀를 판정합니다.
function lungeDepth(pose, width, height) {
  const points = [23, 25, 27, 24, 26, 28].map(index => pose[index]);
  const [leftHip, leftKnee, leftAnkle, rightHip, rightKnee, rightAnkle] = points;
  if (![leftHip, leftAnkle, rightHip, rightAnkle].every(jointVisible)) return null;
  const position = squatPosition(pose);
  if (!position) return null;
  const ankles = [leftAnkle.x, rightAnkle.x];
  const angles = [
    jointVisible(leftKnee) ? angleBetween(leftHip, leftKnee, leftAnkle, width, height) : null,
    jointVisible(rightKnee) ? angleBetween(rightHip, rightKnee, rightAnkle, width, height) : null,
  ];
  const visibleAngles = angles.filter(angle => angle !== null);
  if (!visibleAngles.length) return null;
  const hipX = (leftHip.x + rightHip.x) / 2;
  const ready = Math.abs(ankles[0] - ankles[1]) * width <= position.span * height * 0.16;
  return { ...position, hipX, angle: Math.min(...visibleAngles), angles, ankles, width, height, ready };
}

// 누운 준비 자세를 확인하고 엉덩이 상승 및 최고점에서의 정렬을 측정합니다.
function bridgeHeight(pose, width, height) {
  const points = mostVisibleSide(pose, [[11, 23, 25, 27], [12, 24, 26, 28]]);
  if (!points) return null;
  const [shoulder, hip, knee, ankle] = points;
  const span = Math.abs(ankle.x - shoulder.x) * width / height;
  const angle = angleBetween(shoulder, hip, knee, width, height);
  const kneeAngle = angleBetween(hip, knee, ankle, width, height);
  if (span < .18 || angle === null || kneeAngle === null) return null;
  return {
    hipY: shoulder.y - hip.y,
    span, angle,
    ready: Math.abs(hip.y - shoulder.y) <= span * .15 && kneeAngle <= 135,
  };
}

// 발목과 발의 위치에서 뒤꿈치 상승을 측정합니다.
function heelHeight(pose, width, height) {
  const points = mostVisibleSide(pose, [[25, 27, 29, 31], [26, 28, 30, 32]]);
  if (!points) return null;
  const [knee, ankle, heel, toe] = points;
  const span = Math.abs(heel.x - toe.x) * width / height;
  const angle = angleBetween(knee, ankle, toe, width, height);
  if (span < .025 || angle === null) return null;
  return {
    hipY: toe.y - heel.y,
    span, angle,
    toeX: toe.x * width / height,
    toeY: toe.y,
    ready: Math.abs(toe.y - heel.y) <= span * .18,
  };
}

// 기준 발끝에서 크게 벗어난 움직임은 카프 레이즈의 정상 복귀 후보에서 제외합니다.
function plantedToe(current, baseline) {
  return Math.hypot(current.toeX - baseline.toeX, current.toeY - baseline.toeY) <= baseline.span * .35;
}

// 운동별 필수 측정과 반복 조건을 정의합니다. 공통 집계기는 아래 규칙을 호출합니다.
export const exercises = {
  squat: {
    ...names.squat,
    measure: squatDepth,
    retryInverted: true,
    // 얕은 하강은 서 있을 때보다 무릎이 뚜렷하게 굽었을 때만 집계합니다.
    shallowCycle: (attempt, baseline) => attempt.depth >= .08 && attempt.minimum !== null &&
      baseline.angle - attempt.minimum >= 20,
    assess: position => position.depthValue >= 0 ? 'within' : 'outside',
    depthLabel: position => position.depthValue >= 0 ? '엉덩이 높이가 무릎 높이에 도달' : '엉덩이가 무릎보다 높게 관찰됨',
  },
  pushup: {
    ...names.pushup,
    measure: pushupDepth,
    remainingDepth: 0.20,
    // 영상에서 팔을 편 각도는 개인의 시작 자세를 기준으로 비교합니다.
    canReturn: (position, baseline) => position.aligned &&
      position.span > 0 && position.angle >= Math.max(145, baseline.angle - 8),
    assess: position => position.depthValue <= 90 ? 'within' : 'outside',
    depthLabel: position => position.depthValue <= 90 ? '팔꿈치 안쪽 각도 90° 이하' : '팔꿈치 안쪽 각도 90° 초과',
  },
  lunge: {
    ...names.lunge,
    measure: lungeDepth,
    maxGap: 0.375,
    // 짧은 누락 뒤 영상 속 골반 위치가 연속적인 경우에만 이전 후보를 이어갑니다.
    canReconnect: (previous, current, baseline) => Math.hypot(
      (current.hipX - previous.hipX) * current.width / current.height,
      current.hipY - previous.hipY,
    ) <= baseline.span * 0.4,
    canStart: (position, baseline) => {
      const step = Math.max(...position.ankles.map((x, index) => Math.abs(x - baseline.ankles[index])));
      return step * position.width >= baseline.span * position.height * 0.18;
    },
    canReturn: (position, baseline) => position.ready && position.ankles.every((x, index) =>
      Math.abs(x - baseline.ankles[index]) * position.width <= baseline.span * position.height * 0.12),
    frontAngle: (position, baseline) => {
      const [left, right] = position.ankles.map((x, index) => Math.abs(x - baseline.ankles[index]));
      return position.angles[left > right ? 0 : 1];
    },
    assess: position => position.angle === null ? 'hold' : position.angle <= 90 ? 'within' : 'outside',
    depthLabel: position => {
      if (position.angle === null) return '최저점 앞다리 무릎 각도 판단 보류';
      return position.angle <= 90 ? '앞다리 무릎 안쪽 각도 90° 이하' : '앞다리 무릎 안쪽 각도 90° 초과';
    },
  },
  bridge: {
    angleLabel: '고관절',
    peakLabel: '최고점',
    guide: '측면에서 어깨와 발목이 보이게 촬영하세요. 무릎을 굽히고 엉덩이를 바닥에 내려놓은 자세에서 시작해주세요.',
    measure: bridgeHeight,
    canReturn: position => position.ready,
    assess: position => position.angle >= 155 ? 'within' : 'outside',
    depthLabel: position => position.angle >= 155
      ? '최고점에서 어깨·엉덩이·무릎의 정렬이 관찰됨'
      : '최고점의 몸통과 허벅지 정렬 확인',
  },
  calf: {
    angleLabel: '발목',
    peakLabel: '최고점',
    guide: '측면에서 무릎과 발 전체가 보이게 촬영하세요. 바닥에 양발을 둔 상태로 시작하고 발끝 위치를 유지해주세요.',
    measure: heelHeight,
    minimumDepth: .18,
    canStart: plantedToe,
    canReturn: (position, baseline) => position.ready && plantedToe(position, baseline),
    assess: () => 'within',
    depthLabel: () => '뒤꿈치 상승과 복귀 확인',
  },
};
