// 판정이 멈췄을 때 보여 줄 문구입니다. 왼쪽 값은 공용 판정 코드가 쓰는 보류 이유입니다.
type Guide = { title: string; description: string };

const guides: Record<string, Guide> = {
  '사람 미검출': { title: '카메라 앞으로 돌아와 주세요', description: '머리부터 발끝까지 화면에 들어와야 해요.' },
  '여러 사람 감지': { title: '한 사람만 나오게 해 주세요', description: '뒤에 지나가는 사람도 인식될 수 있어요.' },
  '필수 관절 가림·잘림 또는 낮은 신뢰도': { title: '몸이 잘리지 않게 한 걸음 물러나 주세요', description: '옆에서 다리가 보이게 서 주세요.' },
  '몸통 방향 추정 불안정': { title: '머리 위와 발 아래에 여백을 두세요', description: '한 걸음 물러나면 다시 잡혀요.' },
};

// 관절은 다시 보이지만 아직 서 있는 자세를 확인하지 못한 때입니다.
const standStill: Guide = { title: '잠시 똑바로 서 주세요', description: '서 있는 자세를 확인하면 이어서 세요.' };
const longHold: Guide = { title: '카메라 위치를 다시 맞춰 볼까요?', description: '허리 높이에서 몸 옆면이 머리부터 발끝까지 보이게 해 주세요.' };

export function holdGuide(reason: string | null | undefined, isLong: boolean): Guide {
  if (isLong) return longHold;
  return (reason && guides[reason]) || standStill;
}
