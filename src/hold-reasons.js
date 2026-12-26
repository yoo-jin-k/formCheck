// 판단을 멈춘 이유의 코드와 문구입니다. 판정과 기록에는 코드만 쓰고, 화면과 음성은 여기서 문구를 찾습니다.
// 문구를 고쳐도 저장된 기록의 뜻이 바뀌지 않도록 둘을 나눴습니다.
// 화면과 저장소에 접근하지 않아 웹과 앱이 함께 씁니다.
export const holdReason = {
  noPerson: 'no_person',
  multiplePeople: 'multiple_people',
  jointsHidden: 'joints_hidden',
  torsoFlipped: 'torso_flipped',
  frameGap: 'frame_gap',
  lungeDetected: 'lunge_detected',
  handsHigh: 'hands_high',
  armHidden: 'arm_hidden',
  notLying: 'not_lying',
  // 플랭크에서 몸이 곧지 않아 시간을 멈춘 이유입니다.
  hipsSagging: 'hips_sagging',
  hipsPiked: 'hips_piked',
  kneesBent: 'knees_bent',
  sideSupport: 'side_support',
  notPlank: 'not_plank',
};

// label은 기록 목록과 CSV, title과 description은 운동 중 안내, voice는 음성에 씁니다. 읽지 않는 이유는 voice가 null입니다.
const guides = {
  no_person: {
    label: '사람이 보이지 않음',
    title: '카메라 앞으로 돌아와 주세요',
    description: '머리부터 발끝까지 화면에 들어와야 해요.',
    voice: '몸 전체가 화면에 보이게 해 주세요',
  },
  multiple_people: {
    label: '여러 사람이 보임',
    title: '한 사람만 나오게 해 주세요',
    description: '뒤에 지나가는 사람도 인식될 수 있어요.',
    voice: '한 사람만 화면에 나오게 해 주세요',
  },
  joints_hidden: {
    label: '관절이 가려지거나 잘림',
    title: '몸이 잘리지 않게 한 걸음 물러나 주세요',
    description: '옆에서 다리가 보이게 서 주세요.',
    voice: '몸 전체가 화면에 보이게 해 주세요',
  },
  torso_flipped: {
    label: '몸 방향을 잘못 읽음',
    title: '머리 위와 발 아래에 여백을 두세요',
    description: '한 걸음 물러나면 다시 잡혀요.',
    voice: '한 걸음 물러나 주세요',
  },
  frame_gap: {
    label: '인식이 잠시 끊김',
    title: '잠시 인식이 끊겼어요',
    description: '휴대폰이 뜨거우면 잠시 쉬었다 해 주세요.',
    voice: null,
  },
  lunge_detected: {
    label: '런지처럼 보임',
    title: '런지로 보여서 세지 않아요',
    description: '스쿼트는 두 발을 나란히 두고 앉아 주세요.',
    voice: '두 발을 나란히 두고 앉아 주세요',
  },
  hands_high: {
    label: '손이 내려오지 않음',
    title: '손이 내려오지 않아 세지 않아요',
    description: '데드리프트는 바벨을 잡은 채 숙였다가 일어서 주세요.',
    voice: '바벨을 잡고 숙였다가 일어서 주세요',
  },
  arm_hidden: {
    label: '팔이 가려짐',
    title: '팔이 보이지 않아요',
    description: '휴대폰을 발 쪽으로 옮겨 팔이 원판에 가리지 않게 해 주세요.',
    voice: '팔이 보이지 않아요',
  },
  not_lying: {
    label: '누운 사람이 보이지 않음',
    title: '누운 몸이 보이지 않아요',
    description: '어깨부터 골반까지 옆모습이 보이게 해 주세요.',
    voice: '누운 몸이 보이지 않아요',
  },
  hips_sagging: {
    label: '엉덩이가 처짐',
    title: '엉덩이가 처졌어요',
    description: '배에 힘을 주고 엉덩이를 어깨와 발목 높이에 맞춰 주세요. 그동안은 시간을 멈춰요.',
    voice: '엉덩이를 조금 올려 주세요',
  },
  hips_piked: {
    label: '엉덩이가 솟음',
    title: '엉덩이가 너무 높아요',
    description: '엉덩이를 내려 머리부터 발끝까지 곧게 펴 주세요. 그동안은 시간을 멈춰요.',
    voice: '엉덩이를 조금 내려 주세요',
  },
  knees_bent: {
    label: '무릎이 굽음',
    title: '무릎이 굽었어요',
    description: '무릎을 펴고 발끝으로 버텨 주세요. 그동안은 시간을 멈춰요.',
    voice: '무릎을 펴 주세요',
  },
  side_support: {
    label: '옆으로 버티는 자세가 아님',
    title: '한 팔로 바닥을 짚어 주세요',
    description: '어깨와 골반이 위아래로 포개지게 옆으로 돌아 주세요.',
    voice: '옆으로 돌아 한 팔로 짚어 주세요',
  },
  not_plank: {
    label: '엎드린 자세가 아님',
    title: '엎드린 자세가 보이지 않아요',
    description: '바닥을 짚고 몸을 곧게 펴면 다시 시간을 재요.',
    voice: null,
  },
};

// 모르는 코드면 undefined입니다. 부르는 쪽에서 상황에 맞는 기본 문구를 고릅니다.
export function holdReasonGuide(reason) {
  return Object.hasOwn(guides, reason ?? '') ? guides[reason] : undefined;
}

// 한 구간에 이유가 여럿이면 이 구분 기호로 이어 저장합니다.
const separator = ' / ';

export function joinHoldReasons(reasons) {
  return reasons.join(separator);
}

// 저장된 이유를 목록에 보여 줄 문구로 바꿉니다.
// 코드로 바꾸기 전에 저장한 기록에는 한국어 문장이 들어 있으므로, 모르는 값은 그대로 보여 줍니다.
export function holdReasonLabel(message) {
  return String(message ?? '').split(separator).map(part => holdReasonGuide(part)?.label ?? part).join(separator);
}
