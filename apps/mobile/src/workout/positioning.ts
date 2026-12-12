// 전신 맞추기 화면의 확인 항목입니다.
import type { PoseFrame } from '../pose/frame';

export type PositioningCheck = { key: string; label: string; passed: boolean };

// 옆으로 서면 두 어깨가 겹쳐 보여 어깨 사이 폭이 몸통 길이보다 훨씬 짧아집니다.
// 정면에서는 이 비율이 보통 0.6을 넘습니다. 실기기 시험으로 조정할 값입니다.
const sideViewRatio = 0.45;
const shoulders = [11, 12] as const;
const hips = [23, 24] as const;

function isSideView({ pose }: PoseFrame, aspect: number): boolean {
  if (!pose) return false;
  const [left, right] = shoulders.map(index => pose[index]);
  const [leftHip, rightHip] = hips.map(index => pose[index]);
  // 좌표는 가로와 세로가 따로 0~1로 맞춰져 있어 화면 비율을 곱해야 길이를 비교할 수 있습니다.
  const shoulderWidth = Math.abs(left.x - right.x) * aspect;
  const torso = Math.abs((leftHip.y + rightHip.y) / 2 - (left.y + right.y) / 2);
  return torso > 0 && shoulderWidth / torso < sideViewRatio;
}

// 옆으로 서기는 안내만 하고 시작을 막지 않습니다. 시작 조건은 공용 판정 코드(live-coach.js)가 정합니다.
export function positioningChecks(frame: PoseFrame | null, aspect: number): PositioningCheck[] {
  const reason = frame?.reason;
  const onePerson = Boolean(frame) && reason !== '사람 미검출' && reason !== '여러 사람 감지';
  const wholeBody = onePerson && !reason;
  const side = Boolean(frame && wholeBody && isSideView(frame, aspect));
  return [
    { key: 'body', passed: wholeBody, label: wholeBody ? '몸 전체가 보여요' : '몸 전체가 보이게 서 주세요' },
    { key: 'person', passed: onePerson, label: onePerson ? '한 사람만 보여요' : '한 사람만 나오게 해 주세요' },
    { key: 'side', passed: side, label: side ? '옆으로 잘 서 있어요' : '옆으로 서 주세요' },
  ];
}
