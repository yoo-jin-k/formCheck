import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises } from '../src/exercises.js';
import { holdReason } from '../src/hold-reasons.js';
import { createLiveCoach } from '../src/live-coach.js';
import { measurePose } from '../src/pose-frame.js';
import { createVoiceCues } from '../src/voice-cues.js';

const width = 1000;
const height = 1000;

// 옆에서 본 엎드린 사람입니다. 골반 높이(hipY)와 무릎 높이로 곧은 자세, 처진 자세, 무릎 댄 자세를 만듭니다.
function lying({ hipY = .52, kneeY = .53 } = {}) {
  const pose = Array.from({ length: 33 }, () => ({ x: .5, y: .5, visibility: 1 }));
  for (const [shoulder, hip, knee, ankle] of [[11, 23, 25, 27], [12, 24, 26, 28]]) {
    pose[shoulder] = { x: .3, y: .5, visibility: 1 };
    pose[hip] = { x: .55, y: hipY, visibility: 1 };
    pose[knee] = { x: .7, y: kneeY, visibility: 1 };
    pose[ankle] = { x: .85, y: .55, visibility: 1 };
  }
  return pose;
}

const straight = lying();
const sagging = lying({ hipY: .62, kneeY: .6 });
const piked = lying({ hipY: .38, kneeY: .45 });
const frame = (time, pose) => measurePose(pose, width, height, time, exercises.plank);

// 같은 자세를 seconds초 동안 0.125초 간격으로 넣습니다.
function hold(coach, from, seconds, pose, options) {
  let time = from;
  for (; time < from + seconds - 1e-9; time += .125) coach.push(frame(time, pose), options);
  return time;
}

test('plank faults name the direction the body bends', () => {
  const fault = pose => exercises.plank.fault(frame(0, pose).position);
  assert.equal(fault(straight), null);
  assert.equal(fault(sagging), holdReason.hipsSagging);
  assert.equal(fault(piked), holdReason.hipsPiked);
});

test('plank counts seconds only while the body is straight and reports a hold for the break', () => {
  const coach = createLiveCoach(exercises.plank);
  assert.equal(coach.report().count, null);
  let time = hold(coach, 0, .5, straight);
  assert.equal(coach.read().phase, 'positioning');
  time = hold(coach, time, 10.5, straight);
  assert.equal(coach.read().phase, 'active');
  assert.equal(coach.read().count, 10);
  // 엉덩이가 처진 3초 동안은 시간을 멈춥니다. 처음 0.5초는 관절 흔들림일 수 있어 그대로 잽니다.
  time = hold(coach, time, 3, sagging);
  const broken = coach.read();
  assert.equal(broken.count, 10);
  assert.equal(broken.warning, true);
  assert.equal(broken.holdReason, holdReason.hipsSagging);
  assert.ok(broken.brokenFor >= 2.5);
  hold(coach, time, 5, straight);
  const report = coach.report();
  assert.equal(report.count, 15);
  assert.deepEqual(report.events.map(event => event.message), [holdReason.hipsSagging]);
});

test('plank does not count during the countdown or bridge a long disappearance', () => {
  const coach = createLiveCoach(exercises.plank);
  let time = hold(coach, 0, 3, straight, { counting: false });
  assert.equal(coach.read().phase, 'active');
  assert.equal(coach.read().count, 0);
  time = hold(coach, time, 4, straight);
  assert.equal(coach.read().count, 4);
  const before = coach.read().seconds;
  // 1초까지는 같은 자세로 보고 이어서 재지만, 그보다 오래 사라지면 멈춥니다.
  for (let end = time + 3; time < end; time += .125) coach.push({ time, angle: null, position: null, reason: holdReason.noPerson });
  const lost = coach.read();
  assert.equal(lost.phase, 'holding');
  assert.ok(lost.seconds - before <= 1.01, `사라진 동안 ${lost.seconds - before}초를 쟀습니다`);
  // 돌아오면 곧은 자세로 0.5초 멈춘 뒤 이어서 잽니다.
  hold(coach, time, 3, straight);
  assert.equal(coach.read().phase, 'active');
  assert.ok(coach.read().seconds - lost.seconds >= 2.3);
  assert.deepEqual(coach.report().events.map(event => event.message), [holdReason.noPerson]);
});

test('plank voice reads every ten seconds and the goal instead of every second', () => {
  const voice = createVoiceCues({ getMode: () => 'count', targetReps: 25 });
  const state = count => ({ phase: 'active', count, held: 0, hold: true, countOnly: true });
  voice.next(state(0), 0);
  const spoken = [];
  for (let count = 1; count <= 25; count += 1) spoken.push(voice.next(state(count), count));
  assert.deepEqual(spoken.filter(Boolean), ['10초', '20초', '목표 25초를 채웠어요']);
});
