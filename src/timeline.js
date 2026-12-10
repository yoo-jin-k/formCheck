const plot = { left: 62, right: 588, top: 16, bottom: 165 };
const width = 610;
const height = 198;
const percent = (time, duration) =>
  100 * (plot.left + (plot.right - plot.left) * time / duration) / width;

// 측정값과 완료 반복 및 판단 보류를 같은 영상 시간축에 그립니다.
export function renderTimeline(container, { frames, repetitions, excluded, duration, label, seek }) {
  const canvas = container.querySelector('canvas');
  const cursor = container.querySelector('.timeline-cursor');
  const summary = container.querySelector('.timeline-key');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const context = canvas.getContext('2d');
  context.scale(2, 2);
  const x = time => plot.left + (plot.right - plot.left) * time / duration;
  const y = angle => plot.bottom - (plot.bottom - plot.top) * angle / 180;

  context.font = '13px system-ui';
  context.textAlign = 'right';
  for (const angle of [0, 45, 90, 135, 180]) {
    context.fillStyle = '#505050';
    context.fillText(`${angle}°`, plot.left - 8, y(angle) + 4);
    context.fillStyle = '#dddddd';
    context.fillRect(plot.left, y(angle), plot.right - plot.left, 1);
  }

  for (const { start, end } of repetitions) {
    context.fillStyle = '#eaeaea';
    context.fillRect(x(start), plot.top, x(end) - x(start), plot.bottom - plot.top);
  }

  for (const { start, end } of excluded) {
    const left = x(start);
    const right = Math.min(plot.right, Math.max(left + 2, x(end)));
    context.fillStyle = '#f6f6f6';
    context.fillRect(left, plot.top, right - left, plot.bottom - plot.top);
    context.strokeStyle = '#646464';
    context.lineWidth = 1;
    context.setLineDash([3, 4]);
    context.strokeRect(left, plot.top, right - left, plot.bottom - plot.top);
    context.setLineDash([]);
  }

  context.strokeStyle = '#202020';
  context.lineWidth = 2;
  context.lineJoin = 'round';
  context.beginPath();
  let previousPoint = false;
  for (const { time, angle, reason } of frames) {
    if (reason || angle === null) {
      previousPoint = false;
      continue;
    }
    if (previousPoint) context.lineTo(x(time), y(angle));
    else context.moveTo(x(time), y(angle));
    previousPoint = true;
  }
  context.stroke();

  context.fillStyle = '#505050';
  for (let step = 0; step <= 4; step += 1) {
    const time = duration * step / 4;
    context.textAlign = step === 4 ? 'right' : step === 0 ? 'left' : 'center';
    context.fillText(`${Number(time.toFixed(1))}초`, x(time), plot.bottom + 23);
  }

  summary.textContent = `${label} · 회색 배경은 완료 반복, 점선 테두리는 판단 보류입니다.`;
  canvas.setAttribute('aria-label', `${label}의 시간별 변화. 자세한 구간은 아래 결과에 표시됩니다.`);
  canvas.onclick = event => {
    const bounds = canvas.getBoundingClientRect();
    const chartPoint = (event.clientX - bounds.left) * width / bounds.width;
    const ratio = (chartPoint - plot.left) / (plot.right - plot.left);
    seek(Math.min(1, Math.max(0, ratio)) * duration);
  };
  cursor.style.left = `${percent(0, duration)}%`;
  container.hidden = false;
}

export function moveTimelineCursor(container, time, duration) {
  if (!container.hidden) {
    container.querySelector('.timeline-cursor').style.left = `${percent(time, duration)}%`;
  }
}

export function highlightTimeline(container, repetition, duration) {
  const mark = container.querySelector('.timeline-active');
  mark.hidden = !repetition;
  if (repetition) {
    mark.style.left = `${percent(repetition.start, duration)}%`;
    mark.style.width = `${percent(repetition.end, duration) - percent(repetition.start, duration)}%`;
  }
}

// 같은 분석 간격으로 이어진 보류 샘플을 화면에 표시할 구간으로 합칩니다.
export function mergeExcluded(excluded, sampleInterval) {
  const groups = [];
  for (const { start, end, reason } of excluded) {
    const previous = groups.at(-1);
    if (previous && start - previous.end <= sampleInterval + 1e-6) {
      previous.end = end;
      if (!previous.reasons.includes(reason)) previous.reasons.push(reason);
    } else {
      groups.push({ start, end, reasons: [reason] });
    }
  }
  return groups;
}
