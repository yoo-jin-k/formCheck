import { holdReason } from './hold-reasons.js';
import { angleBetween, estimatedLeg, jointVisible, kneeAngle, kneeHeightGap, mostVisibleSide, squatPosition, thighRatio, torsoLean } from './squat.js';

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

// 양 무릎의 높이 차이(어깨에서 발목까지 길이 대비)가 이보다 크면 런지로 봅니다.
// 시험 영상에서 스쿼트는 촬영 각도와 관계없이 최대 0.15였고, 런지는 최저점에서 0.35 이상이었습니다.
const lungeKneeGap = 0.25;

// 엉덩이와 무릎의 영상상 상대 높이로 스쿼트 깊이를 평가합니다.
// 상체 기울기는 어깨와 엉덩이가 모두 보이는 쪽에서 재고, 보이지 않으면 null로 둡니다.
function squatDepth(pose, width, height, angle) {
  const position = squatPosition(pose);
  const points = mostVisibleSide(pose, [[23, 25], [24, 26]]);
  if (!position || !points || angle === null) return hiddenLegDepth(pose, width, height);
  const [hip, knee] = points;
  const torso = mostVisibleSide(pose, [[11, 23], [12, 24]]);
  return {
    ...position, angle, depthValue: hip.y - knee.y, thighRatio: thighRatio(pose),
    kneeGap: kneeHeightGap(pose, position.span),
    torsoLean: torso ? torsoLean(torso[0], torso[1], width, height) : null,
  };
}

// 짐작한 다리를 쓸 때 상체가 이보다(도) 더 숙여졌으면 스쿼트로 보지 않습니다.
// 시험 영상에서 스쿼트는 대부분 49도 안쪽이었고, 상체를 숙이고 바를 당기는 동작은 중앙값이 62도였습니다.
const hiddenLegLean = 50;

// 다리가 가려진 프레임의 스쿼트 깊이입니다. 골반 높이는 실제로 보이는 값이고, 다리는 움직임을 이어 보는 데만 씁니다.
// ready가 false라 서 있는 기준 자세로는 쓰이지 않습니다. 짐작한 자세를 기준으로 삼으면 다음 반복의 깊이가 모두 틀어집니다.
// legEstimated가 true인 무릎 각도는 짐작한 값이므로 화면에 보여 주거나 저장하지 않습니다.
function hiddenLegDepth(pose, width, height) {
  const points = estimatedLeg(pose);
  if (!points) return null;
  const [shoulder, hip, knee, ankle] = points;
  const span = ankle.y - shoulder.y;
  const lean = torsoLean(shoulder, hip, width, height);
  if (lean === null || lean > hiddenLegLean) return null;
  return {
    hipY: hip.y, span, angle: angleBetween(hip, knee, ankle, width, height), ready: false, legEstimated: true,
    depthValue: hip.y - knee.y, thighRatio: (knee.y - hip.y) / (ankle.y - hip.y),
    kneeGap: kneeHeightGap(pose, span), torsoLean: lean,
  };
}

// 데드리프트에서 이만큼(180도 대비 비율, 약 63도) 접혔는데도 손이 골반 근처나 위에 있으면 바벨을 잡지 않은 동작으로 봅니다.
// 시험 영상 1개에서 바벨을 잡은 손은 이때 골반에서 발목까지 높이의 0.2 이상 내려와 있었습니다.
const handCheckFold = .35;
const handsLow = .1;
// 정면에서는 상체가 카메라 쪽으로 숙여져 접힌 정도가 작게 보입니다. 시험 영상 5개의 최저점은 선 자세보다 0.23~0.35 더 접혔습니다.
// 그래서 이만큼만 접혀도 손이 골반에서 발목까지의 절반 가까이 내려왔으면 바벨을 내린 것으로 봅니다.
const frontFold = .15;
const handsAtShin = .4;
// 다 일어서면 원판이 허벅지와 무릎을 가려 모델의 확신이 0.4~0.66으로 떨어집니다. 이때도 시험 영상 4개에서 각도는 172~180도로 정확했습니다.
// 어깨와 골반은 보통 기준으로 보므로, 무릎만 이 값까지 허용합니다.
const coveredKnee = .2;
// 상체를 이만큼(도) 폈으면 무릎이 조금 굽어 보여도 일어선 것으로 봅니다. 원판에 가린 무릎은 선 자세에서도 133~150도로 잡힐 때가 있습니다.
const uprightHip = 165;
// 상체가 수직선에서 이보다(도) 더 숙여졌으면 엉덩이가 펴져 보여도 일어선 것으로 보지 않습니다.
// 숙인 채 바를 당기는 동작에서 가려진 무릎이 잘못 잡히면, 상체가 70도 숙여졌는데도 엉덩이가 펴진 것으로 보입니다.
const uprightLean = 40;

// 골반에서 상체와 허벅지가 접힌 정도로 데드리프트를 측정합니다. 0은 곧게 선 자세, 0.5는 90도로 접힌 자세입니다.
// 바닥의 원판이 정강이와 발목을 가릴 수 있어, 발목은 화면 안에 있는지만 보고 잘 보이는지는 따지지 않습니다.
function hipFold(pose, width, height) {
  const sides = [[11, 23, 25], [12, 24, 26]];
  const points = mostVisibleSide(pose, sides) ?? mostVisibleSide(pose, sides, [undefined, undefined, coveredKnee]);
  if (!points) return null;
  const [shoulder, hip, knee] = points;
  const [ankle, wrist] = (shoulder === pose[11] ? [27, 15] : [28, 16]).map(index => pose[index]);
  const angle = angleBetween(shoulder, hip, knee, width, height);
  if (angle === null || ankle.y > 1) return null;
  const leg = ankle.y - hip.y;
  return {
    // 집계기는 hipY와 span으로 움직임의 크기를 잽니다. 여기서는 높이 대신 접힌 비율을 넣습니다.
    hipY: (180 - angle) / 180, span: 1, angle,
    kneeAngle: kneeAngle(pose, width, height),
    reach: jointVisible(wrist) && leg > 0 ? (wrist.y - hip.y) / leg : null,
    torsoLean: torsoLean(shoulder, hip, width, height),
  };
}

// 벤치에 누우면 어깨는 제자리에 있습니다. 준비 자세에서 몸통 길이의 이 배율보다 멀어지면 몸을 잘못 찾은 것으로 봅니다.
// 시험 영상에서 실제 반복 중에는 0.81배까지 움직였고, 잘못 센 두 번은 1.42배와 1.57배였습니다.
const benchJump = 1.1;

// 다 편 팔도 비스듬히 찍으면 팔꿈치가 139~149도로 보입니다. 그 대신 손이 어깨보다 충분히 높으므로 높이를 함께 봅니다.
// 시험 영상에서 미는 도중에는 높이가 0.7을 넘어도 팔꿈치가 130도를 넘지 않았습니다.
const obliqueElbow = 138;
const highHands = .75;
const armStraight = ({ angle, lift }, straight, height) =>
  (angle >= straight && lift >= height) || (angle >= obliqueElbow && lift >= highHands);

// 벤치프레스에서 팔을 편 자세는 0에 가깝고, 바를 가슴까지 내리면 0.4를 넘습니다.
// 카메라 쪽 팔의 팔꿈치 각도와, 손이 어깨보다 올라간 높이(몸통 길이 대비)를 함께 보고 더 내려간 쪽을 씁니다.
// 원판이 팔을 가리기 시작하면 팔꿈치가 펴진 것처럼 잘못 잡힐 때가 있어, 각도만 보면 내린 동작을 놓칩니다.
function armPress(pose, width, height) {
  const points = mostVisibleSide(pose, [[11, 13, 15, 23], [12, 14, 16, 24]]);
  if (!points) return null;
  const [shoulder, elbow, wrist, hip] = points;
  const angle = angleBetween(shoulder, elbow, wrist, width, height);
  const torso = Math.hypot((shoulder.x - hip.x) * width, (shoulder.y - hip.y) * height);
  if (angle === null || !torso) return null;
  const lift = (shoulder.y - wrist.y) * height / torso;
  // 높이 0.7은 각도 150도, 높이 0.5는 각도 110도와 같은 값이 되도록 맞춥니다.
  const lowered = Math.max((180 - angle) / 180, .39 - (lift - .5) * 1.11);
  // 집계기는 hipY와 span으로 움직임의 크기를 잽니다. 여기서는 높이 대신 바를 내린 정도를 넣습니다.
  // 몸이 튀었는지 볼 때 쓰는 양 어깨의 중심과 몸통 길이(픽셀)입니다.
  const center = { x: (pose[11].x + pose[12].x) / 2 * width, y: (pose[11].y + pose[12].y) / 2 * height };
  return { hipY: lowered, span: 1, angle, lift, center, torso };
}

// 공개 측면 영상 2개에서 팔과 골반이 보이는데도 발목이 좌우 경계를 넘어 측정이 끊겼습니다.
// 화면 안에서 가려진 다리는 구분할 수 없으므로 몸이 뻗은 방향으로 잘린 경우만 보완합니다.
function croppedPushupSide(pose, width, height) {
  const sides = [[11, 13, 15, 23], [12, 14, 16, 24]].filter(([s, , , h]) => {
    const shoulder = pose?.[s];
    const hip = pose?.[h];
    if (!jointVisible(shoulder) || !jointVisible(hip)) return false;
    const dx = (hip.x - shoulder.x) * width;
    const dy = (hip.y - shoulder.y) * height;
    // 선 자세를 제외하려고 기존 정렬 허용각(180도에서 30도)을 수평선 기준으로도 적용합니다.
    if (!dx || Math.abs(dy) > Math.abs(dx) * Math.tan(Math.PI / 6)) return false;
    const beyond = point => point && (dx > 0 ? point.x > 1 : point.x < 0);
    const knee = pose[h + 2];
    if (!beyond(pose[h + 4])) return false;
    // 무릎까지 보이면 허벅지가 몸통과 이어지는지 확인해 골반을 접은 자세를 제외합니다.
    return beyond(knee) || (jointVisible(knee) && angleBetween(shoulder, hip, knee, width, height) >= 150);
  });
  return mostVisibleSide(pose, sides);
}

// 전신이 보이면 항상 기존 다리 정렬 검사를 우선합니다.
function pushupDepth(pose, width, height) {
  const sides = [[11, 13, 15, 23, 25, 27], [12, 14, 16, 24, 26, 28]];
  const full = mostVisibleSide(pose, sides);
  const cropped = !full && croppedPushupSide(pose, width, height);
  // 다리 신뢰도가 일시적으로 떨어져도 두 관절 모두 화면 안에서 절반 이상이면 정렬을 직접 확인합니다.
  const points = full || cropped || mostVisibleSide(pose, sides, [.65, .65, .65, .65, .5, .5]) ||
    mostVisibleSide(pose, [[11, 13, 15, 23], [12, 14, 16, 24]]);
  if (!points) return null;
  const [shoulder, elbow, wrist, hip, knee, ankle] = points;
  const angle = angleBetween(shoulder, elbow, wrist, width, height);
  const body = ankle ? angleBetween(shoulder, hip, ankle, width, height) : null;
  const leg = ankle ? angleBetween(hip, knee, ankle, width, height) : null;
  const span = wrist.y - shoulder.y;
  if (angle === null || (ankle && (body === null || leg === null))) return null;
  // 다리가 가려졌을 때는 수평에 가까운 몸통과 굽힌 팔로 진행 중인 동작만 추적합니다.
  // 선 자세에서 팔을 굽히는 동작은 제외하고, 정렬을 확인하지 못한 채 복귀하지 않도록 합니다.
  if (!ankle && !cropped && (angle >= 150 || span <= 0 ||
      Math.abs(hip.y - shoulder.y) * height >= Math.abs(hip.x - shoulder.x) * width * .6)) return null;
  // 잘리거나 가려진 다리의 정렬은 미확인으로 남깁니다.
  const aligned = ankle ? body >= 150 && leg >= 150 : null;
  return {
    hipY: -span,
    span,
    angle,
    depthValue: angle,
    ready: span > 0 && angle >= 150 && (aligned === true || Boolean(cropped)),
    aligned,
    legsCropped: Boolean(cropped),
    shoulderX: shoulder.x,
    hipX: hip.x,
  };
}

// 양쪽 발목과 골반의 위치를 유지해 내디딤과 원래 자세로의 복귀를 판정합니다.
function lungeDepth(pose, width, height) {
  const hips = [pose[23], pose[24]];
  if (!hips.every(jointVisible)) return null;
  const position = squatPosition(pose);
  if (!position) return null;
  const feet = [pose[27], pose[28]];
  const knees = [pose[25], pose[26]];
  const angles = knees.map((knee, i) => jointVisible(knee) && jointVisible(feet[i])
    ? angleBetween(hips[i], knee, feet[i], width, height) : null);
  const visibleAngles = angles.filter(angle => angle !== null);
  if (!visibleAngles.length) return null;

  // 옆에서 발이 겹치면 먼 발목의 가시성이 낮아집니다. 한쪽 다리가 온전히 보이고
  // 두 발목이 화면 안에 있을 때만 가시성 0.5까지 발 모음을 확인하며 각도에는 쓰지 않습니다.
  const together = mostVisibleSide(pose, [[27, 28]], [.5, .5]) &&
    Math.abs(feet[0].x - feet[1].x) * width <= position.span * height * .16;
  // 정면에서 뒷발이 가려져도 양 무릎과 앞다리가 보이면 하강을 추적합니다.
  if (!together && !feet.every(jointVisible) && !knees.every(jointVisible)) return null;
  const ankles = feet.map(foot => together || jointVisible(foot) ? foot.x : null);
  const ankleY = feet.map(foot => together || jointVisible(foot) ? foot.y : null);
  const hipX = (hips[0].x + hips[1].x) / 2;
  return { ...position, hipX, angle: Math.min(...visibleAngles), angles, ankles, ankleY, width, height, ready: Boolean(together) };
}

// 정면에서 발을 내디디면 화면 아래로 움직입니다. 작은 흔들림과 양발의 동시 이동을 거르기 위해
// 어깨부터 발목까지 길이의 15% 이상 내려오고 두 발의 높이가 10% 이상 벌어져야 시작합니다.
// 이후 뒷발이 가려지면 보이는 발의 이동량으로 앞다리 각도만 판정합니다.
function forwardFoot(position, baseline) {
  if (!position.ankleY || !baseline.ankleY) return -1;
  return position.ankleY.findIndex((y, i) => y !== null && y - baseline.ankleY[i] >= baseline.span * .15 &&
    (position.ankleY[1 - i] === null || y - position.ankleY[1 - i] >= baseline.span * .1));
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
    // 어깨보다 골반이 어깨와 발목 간 거리의 5% 이상 높으면 이미 상승 중일 수 있어 정지를 확인합니다.
    elevated: shoulder.y - hip.y >= span * .05,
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

// 오버헤드 프레스에서 바를 어깨 앞에 받친 자세의 범위입니다. 손 높이는 어깨보다 올라간 거리를 몸통 길이로 나눈 값입니다.
// 공개 영상에서 받친 자세는 손 높이 -0.2~0.4, 팔꿈치 10~110도였고, 팔을 다 펴면 손 높이가 0.8~1.1이었습니다.
const rackedLift = [-.3, .5];
const rackedElbow = 120;
// 상체가 이보다(도) 숙여졌으면 바를 들어 올리는 중이 아니라 바닥에서 바를 집는 중으로 봅니다.
const pressLean = 35;

// 바를 어깨 앞에 받치면 손과 바가 손목과 팔꿈치를 가려 모델의 확신이 0.6 안팎으로 떨어집니다.
// 이때도 옆모습 공개 영상에서 손 높이는 받친 자세(0 근처)로 맞게 잡혀, 두 관절만 이 값까지 허용합니다.
const coveredHand = .5;

// 서서 바를 어깨에서 머리 위로 미는 동작을 손 높이로 잽니다. 손이 올라갈수록 커집니다.
// 손 높이는 정면과 옆모습 모두에서 같은 방향으로 바뀌어, 비스듬히 찍어도 세는 데 쓸 수 있습니다.
function overheadPress(pose, width, height) {
  const sides = [[11, 13, 15, 23], [12, 14, 16, 24]];
  const points = mostVisibleSide(pose, sides) ?? mostVisibleSide(pose, sides, [undefined, coveredHand, coveredHand]);
  if (!points) return null;
  const [shoulder, elbow, wrist, hip] = points;
  const angle = angleBetween(shoulder, elbow, wrist, width, height);
  const torso = Math.hypot((shoulder.x - hip.x) * width, (shoulder.y - hip.y) * height);
  if (angle === null || !torso) return null;
  const lift = (shoulder.y - wrist.y) * height / torso;
  const upright = (torsoLean(shoulder, hip, width, height) ?? 90) <= pressLean;
  // 집계기는 hipY와 span으로 움직임의 크기를 잽니다. 여기서는 높이 대신 손 높이를 넣어, 밀어 올린 만큼 깊이가 커집니다.
  return {
    hipY: lift, span: 1, angle, lift, hipX: hip.x, pelvisY: hip.y,
    ready: upright && lift >= rackedLift[0] && lift <= rackedLift[1] && angle <= rackedElbow,
  };
}

// 플랭크의 몸이 곧은지 봅니다. 어깨-골반-발목 각도, 어깨-발목 선이 수평선과 이루는 기울기, 골반이 그 선에서 벗어난 방향을 잽니다.
// 처짐(sag)은 어깨-발목 선에서 골반까지의 거리를 선 길이로 나눈 값이고, 아래로 처지면 +, 위로 솟으면 -입니다.
function plankLine(pose, width, height) {
  return bodyLine(mostVisibleSide(pose, [[11, 23, 25, 27], [12, 24, 26, 28]]), width, height);
}

// 일반 플랭크는 잘 보이는 쪽, 사이드 플랭크는 지지하는 쪽의 관절을 사용합니다.
function bodyLine(points, width, height) {
  if (!points) return null;
  const [shoulder, hip, knee, ankle] = points;
  const angle = angleBetween(shoulder, hip, ankle, width, height);
  const kneeAngle = angleBetween(hip, knee, ankle, width, height);
  const dx = (ankle.x - shoulder.x) * width;
  const dy = (ankle.y - shoulder.y) * height;
  const length = Math.hypot(dx, dy);
  if (angle === null || kneeAngle === null || !length) return null;
  const across = dx * (hip.y - shoulder.y) * height - dy * (hip.x - shoulder.x) * width;
  const position = {
    // 집계기를 쓰지 않지만 측정 형식을 다른 운동과 맞춥니다.
    hipY: 0, span: 1, angle, kneeAngle,
    tilt: Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI,
    sag: (dx >= 0 ? 1 : -1) * across / length / length,
  };
  // 앱의 자세 맞추기 화면은 다른 바닥 운동처럼 ready로 시작 자세를 확인합니다.
  return { ...position, ready: plankFault(position) === null };
}

// 몸이 이 각도(도)보다 굽으면 곧은 플랭크로 보지 않습니다.
// 공개 영상에서 바르게 버틴 사람은 145~180도였습니다. 골반 관절은 실제보다 조금 높게 잡혀, 곧아 보여도 150도대로 읽힐 때가 많습니다.
const plankBody = 145;
// 무릎이 이보다(도) 굽으면 무릎을 바닥에 댄 자세로 봅니다. 공개 영상의 플랭크는 모두 150도 이상이었습니다.
const plankKnee = 140;
// 어깨-발목 선이 수평선에서 이보다(도) 더 기울면 엎드린 자세가 아닙니다. 공개 영상에서 팔을 편 플랭크는 35도 이하였습니다.
const plankTilt = 45;

// 플랭크가 곧지 않은 이유 코드입니다. 곧으면 null입니다.
function plankFault(position) {
  if (position.tilt > plankTilt) return holdReason.notPlank;
  if (position.kneeAngle < plankKnee) return holdReason.kneesBent;
  if (position.angle < plankBody) return position.sag > 0 ? holdReason.hipsSagging : holdReason.hipsPiked;
  return null;
}

// 정면 영상에서 양손 중 낮은 손과 양발이 함께 열린 만큼만 계수기에 전달합니다.
function jumpingJack(pose, width, height) {
  if (![11, 12, 23, 24, 27, 28].every(i => jointVisible(pose?.[i]))) return null;
  // 점프 정점에서 손목만 화면 위로 높이의 1~4% 벗어납니다. 5% 이내이고 같은 팔꿈치도 어깨 위에 보일 때만 허용합니다.
  for (const side of [11, 12]) {
    const wrist = pose[side + 4];
    const elbow = pose[side + 2];
    if (!jointVisible(wrist) && !(wrist?.y < 0 && wrist.y >= -.05 &&
        jointVisible({ ...wrist, y: 0 }) && jointVisible(elbow) && elbow.y < pose[side].y)) return null;
  }
  const hips = Math.abs(pose[23].x - pose[24].x) * width;
  const torso = (pose[23].y + pose[24].y - pose[11].y - pose[12].y) * height / 2;
  // 골반 폭이 몸통 높이의 20% 미만이면 옆모습에 가까워 발 간격 비율을 신뢰하기 어렵습니다.
  if (torso <= 0 || hips < torso * .2) return null;
  const hands = [11, 12].map(i => (pose[i].y - pose[i + 4].y) * height / torso);
  const spread = Math.abs(pose[27].x - pose[28].x) * width / hips;
  const angles = [11, 12].map(i => angleBetween(pose[i + 12], pose[i], pose[i + 4], width, height));
  if (angles.includes(null)) return null;
  // 발을 모은 착지에서도 발목 간격이 골반 폭의 1.23배로 보여 1.3배까지 허용합니다.
  // 발만 모은 경우를 거르도록 양손도 어깨 아래로 몸통 길이의 25% 이상 내려와야 합니다.
  const ready = Math.max(...hands) <= -.25 && spread <= 1.3;
  // 어깨 위 몸통 길이의 55%를 머리 높이로 보고, 발목 간격이 골반 폭의 2배가 되면 완전히 열린 1입니다.
  const opening = Math.min(Math.min(...hands) / .55, (spread - 1.2) / .8);
  return { ready, hipY: Math.max(0, opening), span: 1, angle: Math.min(...angles) };
}

// 측면에서 발을 붙이고 무릎을 세운 자세만 추적해 일어서거나 걷는 구간은 끊습니다.
function situp(pose, width, height) {
  const points = mostVisibleSide(pose, [[11, 23, 25, 27], [12, 24, 26, 28]]);
  if (!points) return null;
  const [shoulder, hip, knee, ankle] = points;
  const fold = angleBetween(shoulder, hip, knee, width, height);
  const bend = angleBetween(hip, knee, ankle, width, height);
  const dx = (hip.x - shoulder.x) * width;
  const dy = (hip.y - shoulder.y) * height;
  const torso = Math.hypot(dx, dy);
  // 무릎이 골반 위에 있어야 합니다. 비스듬히 찍으면 누워도 발목이 골반보다 몸통 길이의 40~57% 아래에 보여 60%까지 허용합니다.
  if (fold === null || bend === null || knee.y >= hip.y ||
      Math.abs(hip.y - ankle.y) * height > torso * .6) return null;
  // 바닥 기준 각도(도)는 영상 비율을 복원해 잽니다. 등을 내려도 어깨가 들려 28도까지 보이는 구간이 있어 30도까지 복귀로 봅니다.
  const angle = Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI;
  // 등을 대며 다리를 펴면 무릎이 160도 이상으로 보입니다. 누운 구간에서만 허용하고 올라올 때는 굽힘을 다시 확인합니다.
  if (angle > 30 && bend > 145) return null;
  // 상체가 55도 이상인데 고관절이 100도보다 펴져 있으면 다리 쪽으로 접은 자세가 아닙니다.
  if (angle >= 55 && fold > 100) return null;
  // 연속 반복에서 상체를 세운 정점이 56~57도인 경우도 있어 55도를 기준으로 삼고 짧은 크런치는 제외합니다.
  return { angle, ready: angle <= 30, hipY: Math.max(0, angle - 30), span: 25, hipX: hip.x };
}

// 옆으로 버틸 때는 아래쪽 어깨와 골반, 같은 쪽 다리와 지지 팔을 확인합니다.
function sidePlank(pose, width, height) {
  if (![11, 12, 23, 24].every(i => jointVisible(pose?.[i]))) return null;
  const side = pose[11].y > pose[12].y ? 0 : 1;
  const points = mostVisibleSide(pose, [[11, 23, 25, 27].map(i => i + side)]);
  if (!points) return null;
  const [shoulder, hip, knee, ankle] = points;
  const line = bodyLine(points, width, height);
  if (!line) return null;
  const length = Math.hypot((shoulder.x - ankle.x) * width, (shoulder.y - ankle.y) * height);
  // 어깨와 골반의 세로 간격은 전신 선 길이의 8%, 4% 이상이고 가로 오차보다 커야 엎드린 자세와 구별됩니다.
  function stacked(lower, upper, ratio) {
    const gap = (lower.y - upper.y) * height;
    return gap >= length * ratio && gap > Math.abs(lower.x - upper.x) * width;
  }
  const upright = stacked(shoulder, pose[12 - side], .08) && stacked(hip, pose[24 - side], .04);
  const arm = [pose[13 + side], pose[15 + side]].filter(jointVisible);
  if (!arm.length) return null;
  // 팔꿈치나 손목이 어깨 아래 전신 길이의 10% 이상, 좌우 18% 이내이고 발목과 같은 바닥 높이(오차 12%)인지 봅니다.
  const onFloor = point => (point.y - shoulder.y) * height >= length * .1 &&
    Math.abs(point.x - shoulder.x) * width <= length * .18 &&
    Math.abs(point.y - ankle.y) * height <= length * .12;
  // 위쪽 팔도 같은 지점에서 바닥을 받치면 한 팔 지지로 보지 않습니다. 위쪽 팔은 가려질 수 있습니다.
  const otherArm = [pose[14 - side], pose[16 - side]].filter(jointVisible);
  const supported = arm.some(onFloor) && !otherArm.some(onFloor);
  // 무릎을 바닥에 대고 발만 든 경우를 거르기 위해 무릎이 발목보다 전신 길이의 4% 넘게 낮아지는지 봅니다.
  const kneeDown = (knee.y - ankle.y) * height > length * .04;
  // 계수기 형식의 위치와 길이도 영상 높이 대비 실제 비율로 전달합니다.
  const position = { ...line, hipY: hip.y, span: length / height, upright, supported, kneeDown };
  return { ...position, ready: sideFault(position) === null };
}

// 몸통과 무릎 각도는 기존 플랭크의 기준과 보류 문구를 공유합니다.
function sideFault(position) {
  if (!position?.upright || !position.supported || position.tilt > plankTilt) return holdReason.sideSupport;
  if (position.kneeDown) return holdReason.kneesBent;
  return plankFault(position);
}


// 기준 발끝에서 크게 벗어난 움직임은 카프 레이즈의 정상 복귀 후보에서 제외합니다.
function plantedToe(current, baseline) {
  return Math.hypot(current.toeX - baseline.toeX, current.toeY - baseline.toeY) <= baseline.span * .35;
}

// 운동별 필수 측정과 반복 조건을 정의합니다. 공통 집계기는 아래 규칙을 호출합니다.
export const exercises = {
  squat: {
    ...names.squat,
    name: '스쿼트',
    measure: squatDepth,
    retryInverted: true,
    // 두 발을 앞뒤로 벌려 앉는 동작도 골반은 스쿼트처럼 내려가므로 무릎 높이로 구분합니다.
    mistaken: position => {
      if (position.kneeGap == null) return undefined;
      return position.kneeGap >= lungeKneeGap ? holdReason.lungeDetected : null;
    },
    // 얕은 하강은 서 있을 때보다 무릎이 뚜렷하게 굽었을 때만 집계합니다.
    shallowCycle: (attempt, baseline) => attempt.depth >= .08 && attempt.minimum !== null &&
      baseline.angle - attempt.minimum >= 20,
    assess: position => position.depthValue >= 0 ? 'within' : 'outside',
    depthLabel: position => position.depthValue >= 0 ? '엉덩이 높이가 무릎 높이에 도달' : '엉덩이가 무릎보다 높게 관찰됨',
  },
  // 바닥에서 들어 올려 상체를 다 편 순간을 1회로 셉니다. 자세는 평가하지 않고 횟수만 셉니다.
  // 기준값은 직접 찍은 영상 2개와 여러 사람의 짧은 공개 영상 23개(옆, 비스듬한 각도, 정면)로 맞췄습니다.
  // 같은 영상으로 기준을 정하고 확인했으므로, 실제 카메라에서 다시 확인해야 합니다.
  deadlift: {
    name: '데드리프트',
    angleLabel: '엉덩이',
    guide: '카메라를 고정하고 측면에서 전신과 바벨이 보이게 촬영하세요. 바벨 앞에 서 있는 자세부터 담아주세요.',
    measure: hipFold,
    countOnly: true,
    // 상체가 수평까지 내려갈 수 있어, 어깨가 골반보다 낮다는 이유만으로 잘못 인식한 것으로 보지 않습니다.
    bendsForward: true,
    minimumDepth: .3,
    // 바벨을 내려다보며 선 자세가 기준이 될 수 있어, 처음 자세로 정확히 돌아오지 않아도 상체를 다 폈으면 셉니다.
    remainingDepth: .2,
    // 다리를 넓게 벌리는 자세는 비스듬히 보면 다 일어서도 엉덩이가 147도쯤으로 보여, 무릎과 손의 위치로 다 폈는지 확인합니다.
    canReturn: position => (position.torsoLean ?? 0) <= uprightLean && (position.angle >= 155 ||
      (position.angle >= 145 && position.kneeAngle >= 160 && position.reach !== null && position.reach <= handsLow)),
    shallowCycle: attempt => attempt.depth >= frontFold && attempt.lowest.reach >= handsAtShin,
    // 바닥에서 자세를 다시 잡는 동안은 빼고, 실제로 들기 시작한 시각을 최저점으로 씁니다.
    bottomTolerance: .06,
    // 약 14도입니다. 바벨을 내려다보며 선 상체는 조금씩 흔들리고, 실제로 숙일 때는 0.2초 안에 이 범위를 벗어납니다.
    stillRange: .08,
    isStanding: ({ position }) => position.angle >= 135 &&
      ((position.kneeAngle ?? 180) >= 145 || position.angle >= uprightHip),
    mistaken: position => {
      if (position.hipY < handCheckFold || position.reach === null) return undefined;
      return position.reach < handsLow ? holdReason.handsHigh : null;
    },
  },
  // 팔을 편 자세에서 바를 내렸다가 다시 편 순간을 1회로 셉니다. 자세는 평가하지 않고 횟수만 셉니다.
  // 기준값은 직접 찍은 영상 9개와 여러 사람의 짧은 공개 영상 28개로 맞췄습니다.
  // 같은 영상으로 기준을 정하고 확인했으므로, 실제 카메라에서 다시 확인해야 합니다.
  bench: {
    name: '벤치프레스',
    angleLabel: '팔꿈치',
    guide: '카메라를 고정하고 옆에서 발 쪽으로 조금 비스듬히 촬영하세요. 누워서 팔을 편 자세부터 담아주세요.',
    measure: armPress,
    countOnly: true,
    lying: true,
    hiddenReason: holdReason.armHidden,
    missingReason: holdReason.notLying,
    minimumDepth: .3,
    remainingDepth: .2,
    canReturn: position => armStraight(position, 150, .65),
    // 바를 가슴에 대고 멈춘 시간은 빼고, 실제로 밀기 시작한 시각을 최저점으로 씁니다.
    bottomTolerance: .06,
    // 약 29도입니다. 쉬지 않고 이어서 하는 사람은 팔을 편 채 0.5초만 머물고, 비스듬한 각도에서는 편 팔도 이 정도로 흔들려 보입니다.
    stillRange: .16,
    // 바를 거치대에 건 채 잡고 있으면 손이 머리 쪽에 있어 가슴 위로 든 때보다 조금 낮습니다.
    isStanding: ({ position }) => armStraight(position, 145, .55),
    readyCue: '누워서 팔을 편 채 잠시 멈춰 주세요.',
    jumped: (position, baseline) => Math.hypot(
      position.center.x - baseline.center.x, position.center.y - baseline.center.y,
    ) > baseline.torso * benchJump,
    // 바를 내리면 원판이 팔을 가립니다. 시험 영상에서는 한 번에 0.9초까지 가려졌고, 무거우면 더 오래 걸립니다.
    holdSeconds: 1.5,
  },
  // 바를 어깨 앞에 받친 자세에서 머리 위로 밀었다가 다시 어깨로 내린 순간을 1회로 셉니다. 자세는 평가하지 않고 횟수만 셉니다.
  // 기준값은 여러 사람의 공개 영상 14개(바벨 9개, 덤벨 5개)로 맞췄습니다. 같은 영상으로 기준을 정하고 확인했으므로, 실제 카메라에서 다시 확인해야 합니다.
  press: {
    name: '오버헤드 프레스',
    angleLabel: '팔꿈치',
    guide: '카메라를 고정하고 옆에서 머리 위 바벨까지 보이게 촬영하세요. 바를 어깨 앞에 받친 자세부터 담아주세요.',
    measure: overheadPress,
    countOnly: true,
    minimumDepth: .45,
    remainingDepth: .3,
    isStanding: ({ position }) => position.ready,
    readyCue: '바를 어깨 앞에 받치고 똑바로 선 채 잠시 멈춰 주세요.',
    // 바로 밀어 올릴 때도 받친 자세를 확인하도록 초당 8장 기준 세 프레임에 걸쳐 정지를 확인합니다.
    readySeconds: .25,
    // 손 높이 기준(몸통 길이)으로 약 10%입니다. 바를 받친 채 숨을 고르면 손이 이 정도 흔들립니다.
    stillRange: .1,
    // 바를 집어 올리며 손이 어깨 아래를 통과할 때 기준을 잡으면 이후 복귀 높이가 너무 낮아집니다.
    requireStableVideoStart: true,
    // 바를 머리 위로 올린 순간 모델이 몸을 위아래로 뒤집어 잡거나 손목을 놓치는 일이 있습니다(옆모습 공개 영상 3개, 한 번에 0.3~0.7초).
    // 기본값(0.35초)으로는 그때마다 반복을 놓쳐 실시간 방식이 13개 중 8개를 맞혔고, 0.75초로 늘리자 10개를 맞혔습니다. 1.5초까지 늘려도 같았습니다.
    holdSeconds: .75,
    // 손목 가림이나 일시적인 다인 검출을 같은 시간 범위에서 보류합니다.
    maxGap: .75,
    // 뒤로 사람이 지나가는 동안 측정은 보류하고, 전후 골반이 화면 너비와 높이의 10% 안에 머문 경우에만 잇습니다.
    reconnectMultiple: true,
    canReconnect: (before, after) => Math.abs(before.hipX - after.hipX) < .1 &&
      Math.abs(before.pelvisY - after.pelvisY) < .1,
  },
  pushup: {
    ...names.pushup,
    name: '푸시업',
    measure: pushupDepth,
    trackFromReady: true,
    // 엎드린 몸은 어깨와 골반 높이가 비슷해, 선 운동처럼 몸통이 거꾸로 잡혔는지 따지지 않고 누운 사람만 따라갑니다.
    lying: true,
    // 팔을 편 하이 플랭크에서 화면에 보이는 구간의 정렬을 확인합니다.
    isStanding: ({ position }) => position.ready,
    readyCue: '팔을 펴고 몸을 곧게 편 채 잠시 멈춰 주세요.',
    deeperCue: '첫 반복보다 깊이 내려갔어요. 같은 깊이가 목표라면 이제 밀어 올리세요.',
    // 연속 동작에서는 팔을 편 채 높이가 안정된 구간이 초당 8장 중 두 장(0.125초 간격)에 그치기도 합니다.
    // 팔꿈치가 굽혀진 하강 구간은 준비 시간에 포함하지 않습니다.
    readySeconds: .125,
    // 초당 8장 기준으로 최대 세 장이 빠져도 이어 갑니다. 수직 이동은 푸시업 동작에 포함되므로
    // 어깨와 골반의 가로 이동량만 화면 너비로 정규화한 값으로 비교합니다.
    maxGap: .5,
    canReconnect: (before, after) => Math.hypot(before.shoulderX - after.shoulderX, before.hipX - after.hipX) < .2,
    remainingDepth: 0.20,
    // 영상에서 팔을 편 각도는 개인의 시작 자세를 기준으로 비교합니다.
    // 시작할 때 팔꿈치를 170도 넘게 잠갔다가 반복 중에는 155~165도까지만 펴는 사람이 많아(공개 영상), 150도 이상이면 기준과 관계없이 편 것으로 봅니다.
    canReturn: (position, baseline) => (position.aligned === true || (position.aligned === null && position.legsCropped === true)) &&
      position.span > 0 && position.angle >= Math.max(145, Math.min(150, baseline.angle - 8)),
    assess: position => position.depthValue <= 90 ? 'within' : 'outside',
    depthLabel: position => position.depthValue <= 90 ? '팔꿈치 안쪽 각도 90° 이하' : '팔꿈치 안쪽 각도 90° 초과',
  },
  lunge: {
    ...names.lunge,
    name: '런지',
    measure: lungeDepth,
    // 발이 겹쳐 가려지기 전에 준비를 확인하되 지나가는 자세를 거르도록 초당 8장 기준 네 프레임을 봅니다.
    readySeconds: .375,
    // 두 발을 모으고 무릎을 편 자세에서 시작합니다. 앞뒤로 벌린 채 서 있으면 내디딘 거리를 잴 기준이 틀어집니다.
    isStanding: ({ position }) => position.ready && position.angle >= 135,
    readyCue: '두 발을 모으고 똑바로 선 채 잠시 멈춰 주세요.',
    maxGap: 0.375,
    // 짧은 누락 뒤 영상 속 골반 위치가 연속적인 경우에만 이전 후보를 이어갑니다.
    canReconnect: (previous, current, baseline) => Math.hypot(
      (current.hipX - previous.hipX) * current.width / current.height,
      current.hipY - previous.hipY,
    ) <= baseline.span * 0.4,
    canStart: (position, baseline) => {
      if (position.ankles.includes(null)) return false;
      if (forwardFoot(position, baseline) >= 0) return true;
      const step = Math.max(...position.ankles.map((x, index) => Math.abs(x - baseline.ankles[index])));
      return step * position.width >= baseline.span * position.height * 0.18;
    },
    canReturn: (position, baseline) => position.ready && forwardFoot(position, baseline) < 0 && position.ankles.every((x, index) =>
      Math.abs(x - baseline.ankles[index]) * position.width <= baseline.span * position.height * 0.12),
    frontAngle: (position, baseline) => {
      const front = forwardFoot(position, baseline);
      if (front >= 0) return position.angles[front];
      if (position.ankles.includes(null)) return null;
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
    name: '힙 브리지',
    // 누운 몸은 엉덩이를 들면 어깨가 골반보다 낮아지므로, 몸통이 거꾸로 잡혔는지 따지지 않고 누운 사람만 따라갑니다.
    lying: true,
    // 엉덩이를 바닥에 두고 무릎을 굽힌 자세에서 시작합니다. 이때 고관절 각도는 110~140도라 기본값(145도 이상)으로는 시작하지 못합니다.
    isStanding: ({ position }) => position.ready,
    readyCue: '무릎을 굽히고 엉덩이를 바닥에 둔 채 잠시 멈춰 주세요.',
    deeperCue: '첫 반복보다 높이 올렸어요. 같은 높이가 목표라면 이제 내려오세요.',
    angleLabel: '고관절',
    peakLabel: '최고점',
    guide: '측면에서 어깨와 발목이 보이게 촬영하세요. 무릎을 굽히고 엉덩이를 바닥에 내려놓은 자세에서 시작해주세요.',
    measure: bridgeHeight,
    requireStableVideoStart: true,
    // 골반이 높게 보이는 촬영 각도에서도 두 장 사이 높이 변화가 기준 길이의 3.5% 이내면 시작합니다.
    videoReadySeconds: position => position.elevated ? .125 : 0,
    stillRange: .035,
    canReturn: position => position.ready,
    assess: position => position.angle >= 155 ? 'within' : 'outside',
    depthLabel: position => position.angle >= 155
      ? '최고점에서 어깨·엉덩이·무릎의 정렬이 관찰됨'
      : '최고점의 몸통과 허벅지 정렬 확인',
  },
  calf: {
    name: '카프 레이즈',
    // 발뒤꿈치를 바닥에 붙인 자세에서 시작합니다. 여기서 재는 각도는 무릎-발목-발끝이라 서 있어도 100~120도이므로 기본값을 쓰지 않습니다.
    isStanding: ({ position }) => position.ready,
    readyCue: '발뒤꿈치를 바닥에 붙이고 똑바로 선 채 잠시 멈춰 주세요.',
    deeperCue: '첫 반복보다 높이 올라갔어요. 같은 높이가 목표라면 이제 내려오세요.',
    // 기준 길이가 몸이 아니라 발 길이(화면 높이의 5~10%)라, 기본 범위(3.5%)로는 관절이 조금만 흔들려도 멈춘 것으로 보지 않습니다.
    // 발 길이의 30%, 뒤꿈치가 1~2cm 뜨는 정도까지는 멈춘 것으로 봅니다. 옆모습 공개 영상 4개 모두 이 범위에서 시작했습니다.
    stillRange: .3,
    angleLabel: '발목',
    peakLabel: '최고점',
    guide: '측면에서 무릎과 발 전체가 보이게 촬영하세요. 바닥에 양발을 둔 상태로 시작하고 발끝 위치를 유지해주세요.',
    measure: heelHeight,
    minimumDepth: .18,
    // 뒤꿈치 관절은 내려놓은 뒤에도 발 길이의 4~9%만큼 흔들려 기본 복귀 기준(3.5%)에 닿지 못하는 일이 잦았습니다.
    // 연속 상승 사이 뒤꿈치가 발 길이의 10% 정도 떠 보여도 최고 상승량의 30% 이내이고 발끝이 고정되면 복귀로 봅니다.
    remainingDepth: .3,
    canStart: plantedToe,
    canReturn: (position, baseline) => position.ready && plantedToe(position, baseline),
    assess: () => 'within',
    depthLabel: () => '뒤꿈치 상승과 복귀 확인',
  },
  // 반복 대신 몸을 곧게 편 채 버틴 시간(초)을 셉니다. 집계는 hold-coach.js가 맡고, count에는 버틴 초가 들어갑니다.
  jumpingjack: {
    name: '점핑잭', peakLabel: '최대 벌림', angleLabel: '팔 벌림', countOnly: true, measure: jumpingJack,
    guide: '정면에서 양손을 머리 위까지 올려도 손과 발이 보이게 촬영하세요.',
    readyCue: '팔을 내리고 양발을 모아 주세요.',
    isStanding: ({ position }) => position.ready,
    canReturn: position => position.ready,
    // 연속 점프에서는 닫힌 자세가 한 프레임뿐이어도 양손과 양발을 함께 확인할 수 있습니다.
    readySeconds: 0,
    // 손과 발이 함께 완전히 열린 무차원 깊이 1을 요구합니다.
    minimumDepth: 1,
    // 한 번에 0.6~1.5초인 빠른 동작이라 초당 8장 영상에서 열림과 복귀 사이 두 간격(0.25초)까지 허용합니다.
    minimumDuration: .25,
  },
  situp: {
    name: '윗몸일으키기', peakLabel: '최대 들림', angleLabel: '상체 들림', countOnly: true, measure: situp,
    lying: true, seated: situp,
    guide: '측면에서 어깨와 무릎, 발목이 보이게 촬영하세요. 무릎을 세우고 누운 자세에서 시작하세요.',
    readyCue: '무릎을 세우고 등을 바닥에 내려 주세요.',
    isStanding: ({ position }) => position.ready,
    canReturn: position => position.ready,
    // 연속 동작의 첫 장부터 상체가 올라갈 수 있어 누운 자세 한 장으로 시작합니다.
    readySeconds: 0,
    // 상체를 접을 때 두 장까지 가려져도 골반이 화면 너비의 10% 안에 있으면 이어 갑니다.
    maxGap: .375,
    canReconnect: (before, after) => Math.abs(before.hipX - after.hipX) < .1,
    // 누운 범위에서 상체를 55도까지 세운 비율 1을 채워야 합니다.
    minimumDepth: 1,
  },
  sideplank: {
    name: '사이드 플랭크', angleLabel: '몸 일직선', hold: true, lying: true, countOnly: true,
    guide: '가슴이 카메라를 향하도록 옆으로 돌아 한 팔로 짚고 어깨부터 발목까지 곧게 펴 주세요.',
    readyCue: '한쪽 팔로 바닥을 짚고 옆으로 몸을 곧게 펴 주세요.',
    measure: sidePlank, fault: sideFault,
    // 정적인 버티기에서 잠깐 가려진 관절은 기존 플랭크처럼 1초까지 이어서 봅니다.
    holdSeconds: 1,
  },
  plank: {
    name: '플랭크',
    hold: true,
    countOnly: true,
    // 엎드린 몸은 어깨와 골반 높이가 비슷해, 몸통이 거꾸로 잡혔는지 따지지 않고 누운 사람만 따라갑니다.
    lying: true,
    angleLabel: '몸 일직선',
    guide: '측면에서 어깨부터 발목까지 보이게 촬영하세요. 팔꿈치나 손으로 바닥을 짚고 몸을 곧게 편 자세로 시작해주세요.',
    measure: plankLine,
    fault: plankFault,
    // 버티는 동안은 몸이 거의 움직이지 않아, 관절을 1초까지 놓쳐도 같은 자세로 보고 시간을 이어 잽니다.
    // 기본값(0.35초)으로는 인식이 잠깐 끊길 때마다 다시 준비 자세를 기다려, 옆모습 공개 영상 15개의 오차 합이 45.3초였고 1초로 늘리자 39.3초가 됐습니다.
    // 남은 오차는 대부분 카메라를 움직여 발목이 화면 밖으로 나간 영상(3개)입니다.
    holdSeconds: 1,
    readyCue: '바닥을 짚고 머리부터 발끝까지 곧게 편 채 잠시 멈춰 주세요.',
  },
};
