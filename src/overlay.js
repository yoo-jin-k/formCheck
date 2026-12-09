import { jointVisible } from './squat.js';

// 영상 좌표에 관절을 겹쳐 표시합니다. 가시성 기준을 통과한 관절만 그립니다.
export function drawPose(overlay, pose, connections = [], highlighted = []) {
  const context = overlay.getContext('2d');
  context.clearRect(0, 0, overlay.width, overlay.height);
  if (!pose) return;
  const stroke = Math.max(2, overlay.width / 240);
  context.lineCap = 'round';
  context.beginPath();
  for (const { start, end } of connections) {
    const first = pose[start];
    const second = pose[end];
    if (!jointVisible(first) || !jointVisible(second)) continue;
    context.moveTo(first.x * overlay.width, first.y * overlay.height);
    context.lineTo(second.x * overlay.width, second.y * overlay.height);
  }
  context.strokeStyle = '#181818';
  context.lineWidth = stroke * 2;
  context.stroke();
  context.strokeStyle = '#b6f269';
  context.lineWidth = stroke;
  context.stroke();

  context.strokeStyle = '#181818';
  context.lineWidth = stroke * .6;
  for (const [index, point] of pose.entries()) {
    if (!jointVisible(point)) continue;
    context.beginPath();
    const warn = highlighted.includes(index);
    context.arc(point.x * overlay.width, point.y * overlay.height, warn ? stroke * 1.55 : stroke, 0, Math.PI * 2);
    context.fillStyle = warn ? '#ff4545' : '#d5ff9e';
    context.fill();
    context.stroke();
  }
}
