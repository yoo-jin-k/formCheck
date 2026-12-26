// 관절 좌표를 운동 판정 프레임으로 바꾸는 순수 함수입니다.
// 웹(브라우저 MediaPipe)과 앱(기기 MediaPipe)이 같은 기준으로 판정하도록 이 파일만 함께 씁니다.
// 화면, 카메라, 모델 객체에 접근하지 않습니다. 좌표는 영상 너비와 높이로 정규화된 0~1 값입니다.
import { holdReason } from './hold-reasons.js';
import { kneeAngle, mostVisibleSide } from './squat.js';

// 관절 좌표를 운동별 측정값으로 변환하고 필요한 관절이 없으면 보류 이유 코드(hold-reasons.js)를 반환합니다.
export function measurePose(pose, width, height, time, exercise) {
  const knee = kneeAngle(pose, width, height);
  const position = exercise.measure(pose, width, height, knee);
  const angle = position?.angle ?? null;
  const reason = angle === null || !position ? exercise.hiddenReason ?? holdReason.jointsHidden : null;
  return { time, angle, position, pose, reason, recoverable: reason !== null };
}

// 인물 후보가 정확히 한 명일 때만 운동 규칙으로 평가합니다. 없거나 여러 명이면 보류 사유만 담습니다.
// 한 명을 특정하지 못하면 측정을 보류하고 운동별로 허용한 누락만 이어 갑니다.
export function frameFromCandidates(candidates, width, height, time, exercise) {
  if (candidates.length !== 1) {
    return {
      time, angle: null, reason: candidates.length ? holdReason.multiplePeople : exercise.missingReason ?? holdReason.noPerson,
      recoverable: candidates.length ? Boolean(exercise.reconnectMultiple) : Boolean(exercise.canReconnect),
    };
  }
  return measurePose(candidates[0], width, height, time, exercise);
}

// 어깨가 골반보다 아래에 잡히면 몸통 방향을 잘못 추정한 것으로 봅니다.
// 앞으로 숙이는 운동은 어깨가 골반 높이까지 내려오므로 무릎보다 아래에 있을 때만 잘못된 것으로 봅니다.
// 누워서 하는 운동은 어깨와 골반의 높이가 비슷해 위아래로 구분할 수 없으므로 확인하지 않습니다.
export function invertedTorso(sample, exercise) {
  if (exercise?.lying) return false;
  const pose = sample.pose;
  const [left, right] = exercise?.bendsForward ? [25, 26] : [23, 24];
  return Boolean(pose && pose[11].y > pose[left].y && pose[12].y > pose[right].y);
}

export function filterLivePoseCandidates(landmarks) {
  if (landmarks.length < 2) return landmarks;
  // 한쪽 어깨와 골반이 모두 확인되는 후보는 화면에 일부만 보여도 별도 인물로 취급합니다.
  return landmarks.filter(candidate => mostVisibleSide(candidate, [[11, 23], [12, 24]]));
}

export function validateLiveFrame(frame, inverted) {
  // 측면에서 가려지기 쉬운 얼굴과 발끝은 스쿼트 집계에 필요한 관절이 아닙니다.
  if (!inverted) return frame;
  return { ...frame, reason: holdReason.torsoFlipped, pose: null, angle: null, position: null };
}
