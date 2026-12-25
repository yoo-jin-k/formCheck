// 벤치프레스 횟수 세기를 확인합니다. 관절 위치는 옆에서 본 누운 몸을 만들어 씁니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { exercises } from '../src/exercises.js';
import { createLiveCoach } from '../src/live-coach.js';
import { frameFromCandidates, invertedTorso, validateLiveFrame } from '../src/pose-frame.js';
import { createSubjectSelector } from '../src/subject-selector.js';

const bench = exercises.bench;
const step = 1 / 15;
const up = 0;
const down = 1;

function person(points) {
  const pose = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: .9 }));
  for (const [indices, x, y, visibility = .95] of points) for (const index of indices) pose[index] = { x, y, z: 0, visibility };
  return pose;
}

// 정사각 화면에서 머리를 왼쪽에 두고 누운 사람입니다. lowered는 바를 내린 정도로 0은 편 팔, 1은 가슴에 닿은 때입니다.
function lying(lowered, { armVisibility = .95 } = {}) {
  return person([
    [[11, 12], .3, .62], [[23, 24], .6, .6], [[25, 26], .75, .55], [[27, 28], .75, .85],
    [[13, 14], .3 + .12 * lowered, .48 + .14 * lowered, armVisibility],
    [[15, 16], .3 + .06 * lowered, .34 + .2 * lowered, armVisibility],
  ]);
}

const standing = person([[[11, 12], .8, .2], [[13, 14], .8, .35], [[15, 16], .8, .5], [[23, 24], .8, .55], [[25, 26], .8, .75], [[27, 28], .8, .95]]);

// [내린 정도, 머무는 초, 선택값] 순서로 이어 붙입니다. 자세 사이는 0.6초 동안 고르게 움직입니다.
function run(parts, { others = [] } = {}) {
  const coach = createLiveCoach(bench);
  const subject = createSubjectSelector(bench);
  let state;
  let time = 0;
  let previous = parts[0][0];
  const push = pose => {
    const candidates = subject.select([...others, pose], 720, 720, time);
    const frame = frameFromCandidates(candidates, 720, 720, time, bench);
    state = coach.push(validateLiveFrame(frame, invertedTorso(frame, bench)));
    time += step;
  };
  for (const [lowered, seconds, options] of parts) {
    for (let part = step; part < .6; part += step) push(lying(previous + (lowered - previous) * part / .6));
    for (let left = seconds; left > 0; left -= step) push(lying(lowered, options));
    previous = lowered;
  }
  return { state, repetitions: coach.report().events.filter(event => event.kind === '완료 반복') };
}

const hidden = { armVisibility: .1 };

test('바를 내렸다가 팔을 다 편 순간마다 1회로 세고 깊이는 저장하지 않는다', () => {
  const { state, repetitions } = run([[up, 1], [down, .3], [up, .5], [down, 1], [up, .5]]);
  assert.equal(state.count, 2);
  assert.equal(state.cue, '2회째 셌어요.');
  assert.ok(repetitions.every(event => event.depth === undefined && event.torsoLean === undefined));
  // 가슴에 대고 멈춘 시간은 밀어 올린 시간에 넣지 않습니다.
  assert.ok(repetitions[1].end - repetitions[1].peak < .8);
});

test('바를 내린 동안 원판에 팔이 1초 가려져도 이어서 세고, 보지 못한 최저점은 비워 둔다', () => {
  const { state, repetitions } = run([[up, 1], [down, 1, hidden], [up, .5], [down, .3], [up, .5]]);
  assert.equal(state.count, 2);
  assert.equal(state.held, 0);
  assert.equal(repetitions[0].peak, undefined);
  assert.equal(repetitions[0].angle, undefined);
  assert.ok(repetitions[1].peak > 0);
});

test('오래 가려지면 팔이 보이지 않는다고 알리고 추측해서 세지 않는다', () => {
  const { state } = run([[up, 1], [down, 3, hidden], [up, 1]]);
  assert.equal(state.count, 0);
  assert.equal(state.holdReason, 'arm_hidden');
});

test('팔을 끝까지 펴지 않거나 조금만 내리면 세지 않는다', () => {
  assert.equal(run([[up, 1], [down, .3], [.5, 1], [down, .3]]).state.count, 0);
  assert.equal(run([[up, 1], [.25, .3], [up, .5]]).state.count, 0);
});

test('옆에 선 사람은 무시하고, 선 사람만 있으면 시작하지 않는다', () => {
  assert.equal(run([[up, 1], [down, .3], [up, .5]], { others: [standing] }).state.count, 1);
  const candidates = createSubjectSelector(bench).select([standing], 720, 720, 0);
  assert.equal(frameFromCandidates(candidates, 720, 720, 0, bench).reason, 'not_lying');
});

test('누워서 팔을 펴기 전에는 준비 자세를 안내한다', () => {
  const { state } = run([[down, 1]]);
  assert.equal(state.phase, 'positioning');
  assert.match(state.cue, /누워서 팔을 편 채/);
});

test('몸이 한 순간 엉뚱한 곳으로 튄 프레임은 반복으로 세지 않는다', () => {
  const coach = createLiveCoach(bench);
  // 어깨가 골반 건너편으로 튀고 손이 어깨보다 아래에 잡힌, 실제 영상에서 본 잘못된 자세입니다.
  const jumped = person([
    [[11, 12], .95, .62], [[23, 24], .6, .6], [[25, 26], .4, .55], [[27, 28], .3, .5],
    [[13, 14], .97, .75], [[15, 16], .99, .88],
  ]);
  let state;
  for (let index = 0; index < 45; index += 1) {
    const frame = frameFromCandidates([index === 25 ? jumped : lying(up)], 720, 720, index * step, bench);
    state = coach.push(frame);
  }
  assert.equal(state.count, 0);
  assert.equal(state.phase, 'active');
  assert.equal(state.held, 0);
});

// 발 쪽에서 비스듬히 보면 다 편 팔도 팔꿈치가 약 142도로 보입니다. reach는 손이 올라간 높이(몸통 길이 대비)입니다.
function oblique(lowered, reach) {
  const height = .3 * reach;
  return person([
    [[11, 12], .3, .62], [[23, 24], .6, .6], [[25, 26], .75, .55], [[27, 28], .75, .85],
    [[13, 14], .3 + height / 2 * .345 + .1 * lowered, .62 - height / 2 + .14 * lowered],
    [[15, 16], .3 + .06 * lowered, .62 - height + (height - .08) * lowered],
  ]);
}

function countOblique(reach) {
  const coach = createLiveCoach(bench);
  let state;
  let time = 0;
  // 1초 동안 팔을 편 뒤 2초마다 한 번씩 세 번 내렸다가 폅니다.
  for (; time < 7; time += step) {
    const lowered = time < 1 ? 0 : (1 - Math.cos((time - 1) * Math.PI)) / 2;
    const frame = frameFromCandidates([oblique(lowered, reach)], 720, 720, time, bench);
    state = coach.push(validateLiveFrame(frame, invertedTorso(frame, bench)));
  }
  return state.count;
}

test('비스듬히 찍어 편 팔이 142도로 보여도 손이 충분히 높으면 센다', () => {
  assert.equal(countOblique(.95), 3);
  assert.equal(countOblique(.6), 0);
});

test('몸통이 40도쯤 기울어 보이는 누운 사람은 고르고, 조금 기울어 선 사람은 고르지 않는다', () => {
  const body = degrees => person([
    [[11, 12], .5 - .3 * Math.sin(degrees * Math.PI / 180), .6 - .3 * Math.cos(degrees * Math.PI / 180)], [[23, 24], .5, .6],
  ]);
  assert.equal(createSubjectSelector(bench).select([body(40)], 720, 720, 0).length, 1);
  assert.equal(createSubjectSelector(bench).select([body(20)], 720, 720, 0).length, 0);
});
