// 전신 맞추기 화면의 확인 항목입니다.
import { holdReason } from '@formcheck/core/hold-reasons.js';

import type { PoseFrame } from '../pose/frame';

export type PositioningCheck = { key: string; label: string; passed: boolean };

// 옆으로 서면 두 어깨가 겹쳐 보여 어깨 사이 폭이 몸통 길이보다 훨씬 짧아집니다.
// 정면에서는 이 비율이 보통 0.6을 넘습니다. 실기기 시험으로 조정할 값입니다.
const sideViewRatio = 0.45;
// 코가 화면 위쪽 5% 안에 있으면 머리 윗부분이 잘린 것으로 봅니다.
// 머리가 잘린 영상에서는 인식 모델이 몸을 거꾸로 추정해 판정이 자주 끊겼습니다.
const headMargin = 0.05;
const nose = 0;
const shoulders = [11, 12] as const;
const hips = [23, 24] as const;

function isHeadCut({ pose }: PoseFrame): boolean {
  return Boolean(pose && pose[nose].y < headMargin);
}

function isSideView({ pose }: PoseFrame, aspect: number): boolean {
  if (!pose) return false;
  const [left, right] = shoulders.map(index => pose[index]);
  const [leftHip, rightHip] = hips.map(index => pose[index]);
  // 좌표는 가로와 세로가 따로 0~1로 맞춰져 있어 화면 비율을 곱해야 길이를 비교할 수 있습니다.
  const shoulderWidth = Math.abs(left.x - right.x) * aspect;
  const torso = Math.abs((leftHip.y + rightHip.y) / 2 - (left.y + right.y) / 2);
  return torso > 0 && shoulderWidth / torso < sideViewRatio;
}

// 머리 위 여백과 옆으로 서기는 안내만 하고 시작을 막지 않습니다. 시작 조건은 공용 판정 코드(live-coach.js)가 정합니다.
export function positioningChecks(frame: PoseFrame | null, aspect: number, front = false): PositioningCheck[] {
  const reason = frame?.reason;
  const onePerson = Boolean(frame) && reason !== holdReason.noPerson && reason !== holdReason.multiplePeople;
  // 다리 위치를 짐작한 프레임은 몸 전체가 보인 것이 아닙니다.
  const jointsVisible = onePerson && !reason && !frame?.position?.legEstimated;
  const headCut = Boolean(frame && jointsVisible && isHeadCut(frame));
  const wholeBody = jointsVisible && !headCut;
  const bodyGuide = headCut ? '머리 위가 잘리지 않게 물러나 주세요' : '몸 전체가 보이게 서 주세요';
  const side = Boolean(frame && jointsVisible && isSideView(frame, aspect));
  return [
    { key: 'body', passed: wholeBody, label: wholeBody ? '몸 전체가 보여요' : bodyGuide },
    { key: 'person', passed: onePerson, label: onePerson ? '운동하는 사람을 찾았어요' : '다른 사람보다 카메라에 가까이 서 주세요' },
    front ? { key: 'front', passed: Boolean(jointsVisible && frame?.position?.ready), label: '정면을 보고 팔을 내린 채 양발을 모아 주세요' }
      : { key: 'side', passed: side, label: side ? '옆으로 잘 서 있어요' : '옆으로 서 주세요' },
  ];
}

// 바닥에서 하는 운동(푸시업, 힙 브리지, 플랭크)의 확인 항목입니다. 공용 코드가 바닥에 누운 몸만 골라 주므로, 서 있는 사람만 보이면 찾지 못한 것으로 나옵니다.
// startPose는 운동마다 다른 시작 자세 문구이고, 통과 조건은 공용 코드의 시작 조건(isStanding)과 같은 position.ready입니다.
export function floorChecks(frame: PoseFrame | null, startPose: { passed: string; guide: string }): PositioningCheck[] {
  const reason = frame?.reason;
  const found = Boolean(frame) && reason !== holdReason.noPerson && reason !== holdReason.multiplePeople;
  const bodyVisible = found && !reason;
  const ready = Boolean(bodyVisible && frame?.position?.ready);
  const findGuide = reason === holdReason.multiplePeople ? '다른 사람보다 카메라에 가까이 자리 잡아 주세요' : '바닥에 있는 몸 옆면이 보이게 해 주세요';
  return [
    { key: 'floor', passed: found, label: found ? '바닥에 있는 몸이 보여요' : findGuide },
    { key: 'body', passed: bodyVisible, label: bodyVisible ? '손과 발까지 보여요' : '휴대폰을 조금 멀리 두어 손과 발까지 보이게 해 주세요' },
    { key: 'start', passed: ready, label: ready ? startPose.passed : startPose.guide },
  ];
}

// 누워서 하는 운동의 확인 항목입니다. 공용 코드가 누운 사람만 골라 주므로, 서 있는 사람만 보이면 찾지 못한 것으로 나옵니다.
export function lyingChecks(frame: PoseFrame | null): PositioningCheck[] {
  const reason = frame?.reason;
  const found = Boolean(frame) && reason !== holdReason.notLying && reason !== holdReason.multiplePeople;
  const armVisible = found && !reason;
  // 시작 조건(exercises.js의 bench.isStanding)과 같은 각도입니다.
  const extended = Boolean(armVisible && frame?.angle != null && frame.angle >= 145);
  const lyingGuide = reason === holdReason.multiplePeople ? '다른 사람보다 카메라에 가까이 누워 주세요' : '벤치에 누운 옆모습이 보이게 해 주세요';
  return [
    { key: 'lying', passed: found, label: found ? '누운 몸이 보여요' : lyingGuide },
    { key: 'arm', passed: armVisible, label: armVisible ? '팔이 잘 보여요' : '휴대폰을 발 쪽으로 옮겨 팔이 보이게 해 주세요' },
    { key: 'extended', passed: extended, label: extended ? '팔을 폈어요' : '바를 잡고 팔을 펴 주세요' },
  ];
}
