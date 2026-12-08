const labels = {
  preparing: '준비',
  measuring: '측정 중',
  within: '기준 범위',
  outside: '범위 확인',
  hold: '판단 보류',
};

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

export function playbackPoseStatus(frame, repetition, time, interval) {
  if (!frame || frame.reason) return 'hold';
  if (!repetition) return 'preparing';
  if (Math.abs(time - repetition.bottom) > interval * 3) return 'measuring';
  return repetition.assessment ?? 'measuring';
}
