import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises } from '../src/exercises.js';
import { createLiveCoach } from '../src/live-coach.js';
import { measurePose } from '../src/pose-frame.js';
import { summarize } from '../src/squat.js';
import { createSubjectSelector } from '../src/subject-selector.js';

// 정사각형 화면에서 손목은 고정하고 어깨와 골반을 함께 내립니다.
// 실제 영상 좌표를 쓰지 않고 화면 경계와 관절 신뢰도를 각각 바꿉니다.
function sidePose({ low = false, mirror = false, knee, ankle = [1.2, .55] } = {}) {
  const y = low ? .55 : .3;
  const pose = [];
  const points = [[.3, y], low ? [.45, .65] : [.3, .55], [.3, .8], [.7, y], knee ?? [.95, y], ankle];
  const indices = [11, 13, 15, 23, 25, 27];
  for (const [i, [x, height, visibility = .95]] of points.entries()) {
    pose[indices[i]] = { x: mirror ? 1 - x : x, y: height, visibility };
  }
  return pose;
}

const measure = options => exercises.pushup.measure(sidePose(options), 800, 800);

test('발목이 잘린 양쪽 측면에서 팔을 다시 펴야 웹과 실시간 모두 한 번 셉니다', () => {
  for (const mirror of [false, true]) {
    const coach = createLiveCoach(exercises.pushup);
    const frames = [false, false, false, true, true, true, true, false].map((low, index) =>
      measurePose(sidePose({ mirror, low }), 800, 800, index / 8, exercises.pushup));
    assert.equal(frames[0].position.aligned, null);
    for (const frame of frames.slice(0, -1)) coach.push(frame);
    assert.equal(coach.report().count, 0);
    coach.push(frames.at(-1));
    assert.equal(coach.report().count, 1);
    assert.equal(summarize(frames, exercises.pushup).repetitions.length, 1);
  }
});

test('무릎도 같은 쪽으로 잘리면 수평에 가까운 몸통만 허용합니다', () => {
  const knee = [1.05, .5];
  assert.equal(measure({ knee }).ready, true);
  const upright = sidePose({ knee });
  upright[23] = { x: .4, y: .7, visibility: .95 };
  assert.equal(exercises.pushup.measure(upright, 800, 800), null);
});

test('화면 안 가림과 반대쪽 잘림, 접힌 골반은 잘린 다리로 대체하지 않습니다', () => {
  assert.equal(measure({ ankle: [.99, .6, .2] }), null);
  assert.equal(measure({ ankle: [-.1, .6] }), null);
  assert.equal(measure({ knee: [.85, .3, .2] }), null);
  assert.equal(measure({ knee: [.7, .7] }), null);
});

test('한쪽 다리만 잘리면 반대쪽에 보이는 굽힌 무릎을 우선합니다', () => {
  const pose = sidePose({});
  const full = sidePose({ ankle: [.95, .85] });
  for (const index of [11, 13, 15, 23, 25, 27]) pose[index + 1] = full[index];
  assert.equal(exercises.pushup.measure(pose, 800, 800).ready, false);
});

test('다리 신뢰도가 0.5이면 실제 정렬을 검사하고 팔의 신뢰도 기준은 유지합니다', () => {
  const options = { knee: [.82, .3, .5], ankle: [.98, .3, .5] };
  assert.equal(measure(options).ready, true);
  assert.equal(measure({ ...options, ankle: [.98, .3, .49] }), null);
  assert.equal(measure({ ...options, knee: [.82, .5, .5] }).aligned, false);
  const pose = sidePose(options);
  pose[15].visibility = .64;
  assert.equal(exercises.pushup.measure(pose, 800, 800), null);
});

test('다리가 가려진 하강은 추적하지만 같은 상태에서 준비나 복귀를 인정하지 않습니다', () => {
  const hidden = { low: true, ankle: [.99, .6, .2] };
  const top = measure({});
  const low = measure(hidden);
  assert.equal(low.aligned, null);
  assert.equal(low.ready, false);
  assert.equal(exercises.pushup.canReturn({ ...low, angle: 149 }, { ...top, angle: 155 }), false);
  assert.equal(exercises.pushup.canReturn({ ...top, aligned: false }, top), false);
  const upright = sidePose(hidden);
  upright[23] = { x: .35, y: .85, visibility: .95 };
  assert.equal(exercises.pushup.measure(upright, 800, 800), null);
  const frames = [{}, {}, {}, hidden, hidden, hidden, {}].map((options, index) =>
    measurePose(sidePose(options), 800, 800, index / 8, exercises.pushup));
  const coach = createLiveCoach(exercises.pushup);
  for (const frame of frames) coach.push(frame);
  assert.equal(coach.report().count, 1);
  assert.equal(summarize(frames, exercises.pushup).repetitions.length, 1);
});

test('짧은 관절 누락 뒤 어깨와 골반의 가로 위치가 가까울 때만 반복을 잇습니다', () => {
  const frame = (time, low) => measurePose(sidePose({ low }), 800, 800, time, exercises.pushup);
  const start = [frame(0, false), frame(.5, true)];
  const count = (end, change = {}, recoverable = true) => {
    const finish = frame(end, false);
    Object.assign(finish.position, change);
    const missing = [.625, .75, .875].map(time => ({
      time, angle: null, reason: recoverable ? 'joints_hidden' : 'multiple_people', recoverable,
    }));
    return summarize([...start, ...missing, finish], exercises.pushup).repetitions.length;
  };
  assert.equal(count(1), 1);
  assert.equal(count(1.125), 0);
  assert.equal(count(1, { shoulderX: .55 }), 0);
  assert.equal(count(1, { hipX: .45 }), 0);
  assert.equal(count(1, {}, false), 0);
});

test('실시간 푸시업은 팔을 편 두 프레임으로 준비하고 복귀할 때 셉니다', () => {
  const coach = createLiveCoach(exercises.pushup);
  for (const [index, low] of [false, false, true, true, true, true, false].entries()) {
    coach.push(measurePose(sidePose({ low }), 800, 800, index / 8, exercises.pushup));
  }
  assert.equal(coach.report().count, 1);
});

test('푸시업 준비 전에 보인 낮은 자세에 추적 위치를 고정하지 않습니다', () => {
  const selector = createSubjectSelector(exercises.pushup);
  const select = (time, pose) => {
    pose[12] = pose[11];
    pose[24] = pose[23];
    return selector.select([pose], 800, 800, time);
  };
  const low = sidePose({ low: true, mirror: true });
  const ready = sidePose();
  assert.deepEqual(select(0, low), [low]);
  assert.deepEqual(select(.125, ready), [ready]);
  assert.deepEqual(select(.25, low), []);
});
