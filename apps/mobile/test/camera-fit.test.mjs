// 카메라 영상을 화면 너비에 꽉 맞추는 규칙을 확인합니다. 숫자는 아이폰 16 Pro(393x852pt) 기준입니다.
import assert from 'node:assert/strict';
import test from 'node:test';

const { fitVideo } = await import('../src/pose/cameraFit.ts');
const video = { width: 720, height: 1280 };

test('좌우 여백 없이 너비를 채우고, 넘치는 만큼 위로 올려 발이 패널에 가리지 않게 한다', () => {
  const area = { top: 59, width: 393, height: 560 };
  const { view, position } = fitVideo(video, area);
  assert.equal(view.width, 393);
  assert.equal(position.left, 0);
  assert.ok(Math.abs(position.top + view.height - (area.top + area.height)) < 1e-9);
});

test('영역이 충분히 길면 가운데에 둔다', () => {
  const { view, position } = fitVideo(video, { top: 0, width: 300, height: 700 });
  assert.equal(view.width, 300);
  assert.ok(position.top > 0);
});

test('너무 많이 잘리면 예전처럼 영상 전체를 넣는다', () => {
  const { view, position } = fitVideo(video, { top: 20, width: 800, height: 600 });
  assert.ok(view.height <= 600 && position.left > 0);
});
