// 판정이 멈췄을 때 보여 줄 문구입니다. 이유 코드와 기본 문구는 공용 코드(hold-reasons.js)에 있습니다.
import { holdReason, holdReasonGuide } from '@formcheck/core/hold-reasons.js';

import type { CameraSetup } from './exerciseInfo';

type Guide = { title: string; description: string };

// 앱은 운동하는 사람을 골라 따라가므로(subject-selector.js), 뒤에 사람이 있어도 가까이 서면 다시 셀 수 있습니다.
const appDescriptions: Record<string, string> = {
  [holdReason.multiplePeople]: '어려우면 다른 사람보다 카메라에 가까이 서 주세요.',
};

// 관절은 다시 보이지만 아직 서 있는 자세를 확인하지 못한 때입니다.
const restart: Record<CameraSetup, Guide> = {
  front: { title: '정면을 보고 양발을 모아 주세요', description: '팔을 내리고 손과 발이 모두 보이게 해 주세요.' },
  standing: { title: '잠시 똑바로 서 주세요', description: '서 있는 자세를 확인하면 이어서 세요.' },
  lying: { title: '팔을 펴고 잠시 멈춰 주세요', description: '편 팔을 확인하면 이어서 세요.' },
  floor: { title: '시작 자세로 잠시 멈춰 주세요', description: '시작 자세를 확인하면 이어서 세요.' },
};
const longHold: Record<CameraSetup, Guide> = {
  front: { title: '정면을 보고 양발을 모아 주세요', description: '팔을 내리고 손과 발이 모두 보이게 해 주세요.' },
  standing: { title: '카메라 위치를 다시 맞춰 볼까요?', description: '허리 높이에서 몸 옆면이 머리부터 발끝까지 보이게 해 주세요.' },
  lying: { title: '카메라 위치를 다시 맞춰 볼까요?', description: '바를 거치대에 건 뒤, 휴대폰을 발 쪽으로 옮겨 팔이 보이게 해 주세요.' },
  floor: { title: '카메라 위치를 다시 맞춰 볼까요?', description: '휴대폰을 낮게 두고, 바닥에 있는 몸 옆면이 머리부터 발끝까지 보이게 해 주세요.' },
};

export function holdGuide(reason: string | null | undefined, isLong: boolean, setup: CameraSetup = 'standing'): Guide {
  if (setup === 'front' && reason === holdReason.jointsHidden) return restart.front;
  if (isLong) return longHold[setup];
  const guide = holdReasonGuide(reason);
  if (!reason || !guide) return restart[setup];
  return { title: guide.title, description: appDescriptions[reason] ?? guide.description };
}
