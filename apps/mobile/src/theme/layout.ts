// 간격, 모서리, 부품 크기입니다. 간격은 4의 배수만 씁니다.
export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 14, xl: 16, xxl: 24, full: 999 } as const;

// 글자를 키워도 칸을 벗어나면 안 되는 곳의 최대 배율입니다. 본문에는 제한을 두지 않습니다.
export const maxTextScale = {
  // 원이나 칩처럼 크기가 정해진 모양 안의 글자입니다.
  fixed: 1.2,
  // 카메라 위 패널과 상단 바입니다. 더 커지면 몸이 보이는 영역이나 제목 자리가 모자랍니다.
  panel: 1.3,
  // 한 줄로 유지해야 하는 버튼 이름과 나란히 놓은 숫자입니다.
  control: 1.5,
} as const;

export const size = {
  // 손가락으로 누르는 요소의 최소 크기입니다.
  touch: 44,
  input: 52,
  chip: 32,
  row: 56,
  rowWithCaption: 68,
  icon: 24,
} as const;
