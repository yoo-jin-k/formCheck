// 데드리프트 횟수 세기를 확인합니다. 관절 위치는 측면에서 본 몸을 각도로 만들어 씁니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { exercises } from '../src/exercises.js';
import { createLiveCoach } from '../src/live-coach.js';
import { frameFromCandidates, invertedTorso, validateLiveFrame } from '../src/pose-frame.js';

const step = 1 / 15;
const upright = { lean: 4, knee: 4 };
// 바벨을 잡은 자세입니다. lean은 상체, knee는 허벅지와 정강이가 수직선에서 기운 각도(도)입니다.
const bottom = { lean: 60, knee: 45 };

// 정사각 화면에서 왼쪽을 보고 선 사람입니다. 팔은 어깨에서 아래로 늘어뜨립니다(handsUp이면 어깨 높이).
// hand는 어깨에서 손까지 내려온 길이, kneeSeen은 무릎의 보임 정도입니다.
function pose({ lean, knee, hand = .3, kneeSeen = .95 }, { handsUp = false, ankleVisibility = .95 } = {}) {
  const rad = degrees => degrees * Math.PI / 180;
  const ankle = { x: .5, y: .9 };
  const kneePoint = { x: ankle.x - .2 * Math.sin(rad(knee * .4)), y: ankle.y - .2 * Math.cos(rad(knee * .4)) };
  const hip = { x: kneePoint.x + .2 * Math.sin(rad(knee)), y: kneePoint.y - .2 * Math.cos(rad(knee)) };
  const shoulder = { x: hip.x - .28 * Math.sin(rad(lean)), y: hip.y - .28 * Math.cos(rad(lean)) };
  const wrist = { x: shoulder.x, y: shoulder.y + (handsUp ? 0 : hand) };
  const points = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: .9 }));
  for (const [indices, point, visibility] of [
    [[11, 12], shoulder, .95], [[15, 16], wrist, .95], [[23, 24], hip, .95], [[25, 26], kneePoint, kneeSeen], [[27, 28], ankle, ankleVisibility],
  ]) for (const index of indices) points[index] = { ...point, z: 0, visibility };
  return points;
}

// 자세를 [자세, 초] 순서로 이어 붙여 집계기에 넣습니다. 자세 사이는 0.8초 동안 고르게 움직입니다.
function run(parts, options) {
  const coach = createLiveCoach(exercises.deadlift);
  const states = [];
  let time = 0;
  let previous = parts[0][0];
  const push = posture => {
    const frame = frameFromCandidates([pose(posture, options)], 720, 720, time, exercises.deadlift);
    states.push(coach.push(validateLiveFrame(frame, invertedTorso(frame, exercises.deadlift))));
    time += step;
  };
  for (const [posture, seconds] of parts) {
    for (let part = step; part < .8; part += step) {
      const mix = (key, usual) => {
        const from = previous[key] ?? usual;
        return from + ((posture[key] ?? usual) - from) * part / .8;
      };
      push({ lean: mix('lean'), knee: mix('knee'), hand: mix('hand', .3), kneeSeen: mix('kneeSeen', .95) });
    }
    for (let left = seconds; left > 0; left -= step) push(posture);
    previous = posture;
  }
  return { state: states.at(-1), states, events: coach.report().events };
}

const set = [[upright, 1], [bottom, 3], [upright, 1], [bottom, .2], [upright, 1], [bottom, .2], [upright, 1]];

test('바닥에서 들어 올려 상체를 다 편 순간마다 1회로 센다', () => {
  const { state, events } = run(set);
  assert.equal(state.count, 3);
  assert.equal(state.warning, false);
  assert.equal(state.cue, '3회째 셌어요.');
  // 깊이는 비교하지 않으므로 저장하지 않고, 바닥에서 머문 시간은 상승 시간에 넣지 않습니다.
  assert.ok(events.every(event => event.depth === undefined));
  assert.ok(events[0].end - events[0].peak < 1);
});

test('원판에 발목이 가려져도 센다', () => {
  assert.equal(run(set, { ankleVisibility: .1 }).state.count, 3);
});

test('바벨을 내려다보며 서 있다가 시작해도 첫 회부터 센다', () => {
  assert.equal(run([[{ lean: 24, knee: 8 }, 1], ...set.slice(1)]).state.count, 3);
});

test('준비하는 동안 상체가 조금 흔들려도 첫 회를 놓치지 않는다', () => {
  const sway = [24, 17, 25, 18].map(lean => [{ lean, knee: 8 }, .1]);
  assert.equal(run([...sway, ...set.slice(1)]).state.count, 3);
});

test('상체를 다 펴지 않으면 세지 않는다', () => {
  assert.equal(run([[upright, 1], [bottom, 1], [{ lean: 35, knee: 15 }, 1], [bottom, 1]]).state.count, 0);
});

test('상체만 살짝 숙였다 편 것은 세지 않는다', () => {
  assert.equal(run([[upright, 1], [{ lean: 35, knee: 8 }, .5], [upright, 1]]).state.count, 0);
});

test('손이 내려오지 않는 스쿼트는 세지 않고 이유를 알린다', () => {
  const { state } = run(set, { handsUp: true });
  assert.equal(state.count, 0);
  assert.equal(state.holdReason, 'hands_high');
});

test('상체가 수평보다 조금 더 내려가도 측정을 멈추지 않는다', () => {
  const { state } = run([[upright, 1], [{ lean: 94, knee: 20 }, 1], [upright, 1]]);
  assert.equal(state.count, 1);
  assert.equal(state.held, 0);
});

// 정면에서는 상체가 카메라 쪽으로 숙여져 엉덩이가 약 144도까지만 접혀 보입니다.
const frontBottom = { lean: 20, knee: 16 };

test('정면에서 조금만 접혀 보여도 손이 정강이까지 내려오면 센다', () => {
  const low = { ...frontBottom, hand: .5 };
  assert.equal(run([[upright, 1], [low, .5], [upright, 1], [low, .5], [upright, 1]]).state.count, 2);
});

test('조금 숙였지만 손이 내려오지 않았으면 세지 않는다', () => {
  assert.equal(run([[upright, 1], [frontBottom, .5], [upright, 1], [frontBottom, .5], [upright, 1]]).state.count, 0);
});

test('다 일어섰을 때 원판이 무릎을 가려도 센다', () => {
  const covered = { ...upright, kneeSeen: .4 };
  assert.equal(run([[covered, 1], [bottom, .5], [covered, 1], [bottom, .5], [covered, 1]]).state.count, 2);
});

test('다리를 넓게 벌려 다 일어서도 엉덩이가 147도로 보이면 무릎과 손 위치로 센다', () => {
  const sumo = { lean: 20, knee: 13 };
  assert.equal(run([[sumo, 1], [bottom, .5], [sumo, 1], [bottom, .5], [sumo, 1]]).state.count, 2);
});

test('상체를 숙인 채로는 엉덩이가 펴져 보여도 세지 않는다', () => {
  // 가려진 무릎이 엉덩이 뒤쪽에 잘못 잡혀, 숙인 상체와 허벅지가 일직선처럼 보이는 경우입니다.
  const bentOver = { lean: 70, knee: -60 };
  assert.equal(run([[upright, 1], [bottom, .5], [bentOver, .3], [bottom, .5], [bentOver, .3], [bottom, .5]]).state.count, 0);
});
