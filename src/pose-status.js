const labels = {
  preparing: '준비',
  measuring: '측정 중',
  within: '기준 범위',
  outside: '범위 확인',
  hold: '판단 보류',
};

// 자세 상태 배지를 갱신하고 범위 경고일 때 구체적인 관찰 이유를 표시합니다.
export function displayPoseStatus(element, state, reason) {
  const label = state === 'outside' && reason ? reason : labels[state];
  const text = element.querySelector('.pose-status-text');
  if (element.dataset.state === state && text.textContent === label) return;
  element.dataset.state = state;
  text.textContent = label;
}

export function livePoseStatus(state) {
  if (state.frameHeld || state.phase === 'holding') return 'hold';
  if (state.phase === 'positioning' || state.reacquiring) return 'preparing';
  if (state.warning) return 'outside';
  if (state.matched) return 'within';
  return 'measuring';
}

// 재생 중 판단 보류를 우선 표시하고, 측정된 극점 부근에서만 기준 범위를 평가합니다.
export function playbackPoseStatus(frame, repetition, time, interval) {
  if (!frame || frame.reason) return 'hold';
  if (!repetition) return 'preparing';
  if (Math.abs(time - repetition.bottom) > interval * 3) return 'measuring';
  return repetition.assessment ?? 'measuring';
}
