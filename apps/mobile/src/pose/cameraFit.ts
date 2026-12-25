// 운동 화면에서 카메라 영상을 놓을 크기와 위치(포인트)를 정합니다. 화면에 의존하지 않아 Node 테스트로 확인합니다.

// 영상 너비를 화면 너비에 꽉 맞춥니다(2026-12-17 사용자 요청: 좌우 여백 없애기).
// 영역보다 길면 아래 끝을 하단 패널 위에 맞추고 위쪽을 상태 표시줄 뒤로 올립니다. 발이 패널에 가리면 촬영 위치를 맞출 수 없어서입니다.
// 화면 위로 잘리는 부분이 영상 높이의 이 비율을 넘으면(가로가 넓은 화면) 머리가 잘리지 않게 예전처럼 영상 전체를 넣습니다.
const maxCropRatio = 0.2;

export function fitVideo(video: { width: number; height: number }, area: { top: number; width: number; height: number }) {
  const bottom = area.top + area.height;
  const fill = area.width / video.width;
  const filled = { width: area.width, height: video.height * fill };
  if (filled.height <= area.height) {
    return { view: filled, position: { left: 0, top: area.top + (area.height - filled.height) / 2 } };
  }
  const top = bottom - filled.height;
  if (top >= 0 || -top / filled.height <= maxCropRatio) return { view: filled, position: { left: 0, top } };
  const scale = Math.min(area.width / video.width, area.height / video.height);
  const view = { width: video.width * scale, height: video.height * scale };
  return { view, position: { left: (area.width - view.width) / 2, top: area.top + (area.height - view.height) / 2 } };
}
