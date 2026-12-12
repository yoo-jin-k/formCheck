// 앱 전체 색입니다. 색을 바꿀 때는 이 파일만 고칩니다.
// 파랑(accent)은 진행 상태와 선택 표시에만, 노랑(warn)은 자세 주의에만, 빨강(danger)은 오류와 삭제에만 씁니다.
export const colors = {
  background: '#FFFFFF',
  surface: '#F5F5F6',
  fill: '#EAEAEC',
  line: '#EAEAEC',
  strongLine: '#D4D4D8',

  text: '#111113',
  textSecondary: '#6B6B73',
  textTertiary: '#A1A1AA',
  inverse: '#FFFFFF',

  accent: '#2F5BFF',
  warn: '#C98A00',
  warnText: '#6B4700',
  warnSurface: '#FFF8E6',
  danger: '#D92D20',

  // 카메라 영상 위에 겹치는 요소입니다. 어두운 화면에서 읽히도록 파랑을 밝힌 값을 따로 둡니다.
  camera: '#3F3F46',
  accentOnCamera: '#6F9BFF',
  cameraControl: 'rgba(0,0,0,0.5)',
  cameraTrack: 'rgba(255,255,255,0.25)',
  poseDimmed: 'rgba(255,255,255,0.35)',
  scrim: 'rgba(0,0,0,0.6)',
} as const;

export type ColorName = keyof typeof colors;
