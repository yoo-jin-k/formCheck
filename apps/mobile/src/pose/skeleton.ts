// 화면에 그릴 관절 연결선입니다. 얼굴과 손가락은 운동 판정에 쓰지 않아 몸통과 팔다리만 그립니다.
// 번호는 MediaPipe 관절 번호입니다(11, 12 어깨, 23, 24 골반, 25, 26 무릎, 27, 28 발목).
export const bodyConnections: [number, number][] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [11, 13], [13, 15], [12, 14], [14, 16],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 31], [28, 32],
];

export const bodyJoints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32];

// 카메라 미리보기는 화면을 꽉 채우도록 잘려서 보이므로(aspect fill), 같은 비율로 좌표를 옮겨야 관절 위치가 맞습니다.
export function fillTransform(frame: { width: number; height: number }, view: { width: number; height: number }) {
  const scale = Math.max(view.width / frame.width, view.height / frame.height);
  const offsetX = (view.width - frame.width * scale) / 2;
  const offsetY = (view.height - frame.height * scale) / 2;
  return (x: number, y: number) => ({ x: x * frame.width * scale + offsetX, y: y * frame.height * scale + offsetY });
}
