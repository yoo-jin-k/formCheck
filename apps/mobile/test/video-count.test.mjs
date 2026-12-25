// 앨범 영상에서 뽑은 관절로 반복을 세는 과정을 확인합니다. 관절은 옆에서 본 스쿼트를 각도로 만들어 씁니다.
import './core-alias.mjs';

import assert from 'node:assert/strict';
import test from 'node:test';

const { countVideo } = await import('../src/workout/videoCount.ts');

const step = 1 / 15;
// lean은 상체, thigh는 허벅지, shin은 정강이가 수직선에서 기운 각도(도)입니다.
const standing = { lean: 3, thigh: 3, shin: 2 };
const bottom = { lean: 30, thigh: 85, shin: 25 };

// 모듈이 보내는 형식([x, y, z, visibility] 33개)으로 사람 한 명을 만듭니다.
function person({ lean, thigh, shin }) {
  const move = (from, length, degrees) => ({
    x: from.x + length * Math.sin(degrees * Math.PI / 180), y: from.y - length * Math.cos(degrees * Math.PI / 180),
  });
  const ankle = { x: .5, y: .9 };
  const knee = move(ankle, .2, shin);
  const hip = move(knee, .2, -thigh);
  const shoulder = move(hip, .28, lean);
  const head = move(shoulder, .1, lean);
  const points = Array.from({ length: 33 }, () => [head.x, head.y, 0, .95]);
  for (const [indices, point] of [[[11, 12], shoulder], [[23, 24], hip], [[25, 26], knee], [[27, 28], ankle]]) {
    for (const index of indices) points[index] = [point.x, point.y, 0, .95];
  }
  return points;
}

// [자세, 머무는 초]를 이어 붙인 영상입니다. empty이면 그동안 사람이 없습니다.
function video(parts) {
  const frames = [];
  let time = 0;
  let previous = parts[0][0];
  const push = posture => {
    frames.push({ timestamp: time, poses: posture === 'empty' ? [] : [person(posture)] });
    time += step;
  };
  for (const [posture, seconds] of parts) {
    if (posture !== 'empty' && previous !== 'empty') {
      for (let part = step; part < .8; part += step) {
        const mix = key => previous[key] + (posture[key] - previous[key]) * part / .8;
        push({ lean: mix('lean'), thigh: mix('thigh'), shin: mix('shin') });
      }
    }
    for (let left = seconds; left > 0; left -= step) push(posture);
    previous = posture;
  }
  return { width: 720, height: 720, duration: time, frames };
}

test('영상 속 반복을 실시간 운동과 같은 기준으로 세고 무게를 함께 남긴다', () => {
  const { result, startedAt, mainHoldReason } = countVideo('squat', 60, video([
    [standing, 1], [bottom, .3], [standing, .8], [bottom, .3], [standing, .8], [bottom, .3], [standing, 1],
  ]));
  assert.equal(result.count, 3);
  assert.equal(result.loadKg, 60);
  assert.equal(result.equipment, '바벨');
  assert.ok(startedAt !== null && startedAt < 1);
  assert.equal(mainHoldReason, null);
  assert.equal(result.events.filter(event => event.kind === '완료 반복').length, 3);
});

test('시작 자세가 없거나 사람이 없는 영상은 0회가 아니라 측정하지 못한 것으로 남긴다', () => {
  assert.equal(countVideo('squat', null, video([['empty', 3]])).result.count, null);
  // 앉은 채로 시작해 끝까지 서지 않으면 시작 자세를 찾지 못합니다.
  assert.equal(countVideo('squat', null, video([[bottom, 3]])).result.count, null);
});

test('세는 도중 사람이 사라지면 그 이유를 알려 준다', () => {
  const { result, mainHoldReason } = countVideo('squat', 0, video([
    [standing, 1], [bottom, .3], [standing, 1], ['empty', 1.5],
  ]));
  assert.equal(result.count, 1);
  assert.equal(result.equipment, '맨몸');
  assert.equal(result.loadKg, 0);
  assert.equal(mainHoldReason, 'no_person');
});

test('영상 시각으로 반복 구간을 나누고 얕은 반복을 먼저 보여 준다', async () => {
  const { reviewVideo, formatClock } = await import('../src/workout/videoReview.ts');
  const half = { lean: 15, thigh: 45, shin: 12 };
  // 영상이 2초부터 시작하는 것처럼 시각을 옮겨, 기록 시각에 offset을 더하는지 확인합니다.
  const shifted = video([[standing, 1], [bottom, .3], [standing, .8], [half, .3], [standing, 1]]);
  shifted.frames.forEach(frame => { frame.timestamp += 2; });
  const count = countVideo('squat', 60, shifted);
  const review = reviewVideo(count, shifted.duration + 2);
  assert.equal(review.repetitions.length, 2);
  assert.ok(review.repetitions[0].start > 2.5, '영상 시작부터의 시각이어야 함');
  assert.equal(review.repetitions[1].shallow, true);
  assert.equal(review.firstConcern, 2);
  assert.ok(review.repetitions[0].clip.start >= 0 && review.repetitions[1].clip.end <= shifted.duration + 2);
  assert.equal(formatClock(65.4), '1:05');
});
