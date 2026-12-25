// 헐렁한 바지나 랙에 다리가 가려진 스쿼트를 확인합니다. 관절 위치는 측면에서 본 몸을 각도로 만들어 씁니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { exercises } from '../src/exercises.js';
import { createLiveCoach } from '../src/live-coach.js';
import { frameFromCandidates, invertedTorso, validateLiveFrame } from '../src/pose-frame.js';

const step = 1 / 15;
// lean은 상체, thigh는 허벅지, shin은 정강이가 수직선에서 기운 각도(도)입니다.
const standing = { lean: 3, thigh: 3, shin: 2 };
const squat = { lean: 30, thigh: 85, shin: 25 };
const rowTop = { lean: 65, thigh: 45, shin: 15 };
const rowBottom = { lean: 65, thigh: 75, shin: 20 };

// legVisibility는 무릎과 발목의 신뢰도입니다. 0.65보다 낮으면 가려진 것으로 봅니다.
function pose({ lean, thigh, shin }, legVisibility) {
  const move = (from, length, degrees) => ({
    x: from.x + length * Math.sin(degrees * Math.PI / 180), y: from.y - length * Math.cos(degrees * Math.PI / 180),
  });
  const ankle = { x: .5, y: .9 };
  const knee = move(ankle, .2, shin);
  const hip = move(knee, .2, -thigh);
  const shoulder = move(hip, .28, lean);
  const points = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: .9 }));
  for (const [indices, point, visibility] of [
    [[11, 12], shoulder, .95], [[23, 24], hip, .95], [[25, 26], knee, legVisibility], [[27, 28], ankle, legVisibility],
  ]) for (const index of indices) points[index] = { ...point, z: 0, visibility };
  return points;
}

// [자세, 머무는 초, 다리 신뢰도]를 이어 붙입니다. 자세 사이는 0.8초 동안 고르게 움직입니다.
function run(parts) {
  const coach = createLiveCoach(exercises.squat);
  let state;
  let time = 0;
  let previous = parts[0][0];
  const push = (posture, visibility) => {
    const frame = frameFromCandidates([pose(posture, visibility)], 720, 720, time, exercises.squat);
    state = coach.push(validateLiveFrame(frame, invertedTorso(frame, exercises.squat)));
    time += step;
  };
  for (const [posture, seconds, visibility = .95] of parts) {
    for (let part = step; part < .8; part += step) {
      const mix = key => previous[key] + (posture[key] - previous[key]) * part / .8;
      push({ lean: mix('lean'), thigh: mix('thigh'), shin: mix('shin') }, visibility);
    }
    for (let left = seconds; left > 0; left -= step) push(posture, visibility);
    previous = posture;
  }
  return { state, events: coach.report().events };
}

test('앉아 있는 동안 다리가 가려져도 반복을 센다', () => {
  const { state, events } = run([[standing, 1], [squat, .4, .3], [standing, 1], [squat, .4, .3], [standing, 1]]);
  assert.equal(state.count, 2);
  assert.equal(state.held, 0);
  // 다리가 가려진 채 잰 무릎 각도는 짐작한 값이므로 남기지 않습니다.
  assert.ok(events.every(event => event.minimumAngle == null && event.minimum == null));
});

test('다리가 한 번도 보이지 않으면 세트를 시작하지 않는다', () => {
  const { state } = run([[standing, 2, .3], [squat, .4, .3], [standing, 1, .3]]);
  assert.equal(state.phase, 'positioning');
  assert.equal(state.count, 0);
});

test('상체를 깊이 숙인 채 다리가 가려진 움직임은 세지 않는다', () => {
  const { state } = run([[standing, 1], [rowTop, .5, .3], [rowBottom, .3, .3], [rowTop, .3, .3], [rowBottom, .3, .3], [rowTop, .5, .3]]);
  assert.equal(state.count, 0);
});

test('바를 메고 걷느라 골반만 오르내린 것은 세지 않고, 얕아도 무릎을 굽히면 센다', () => {
  // 골반이 같은 높이만큼 내려가고 허벅지 비율도 조금 줄지만, 무릎은 거의 펴져 있습니다.
  const walk = createLiveCoach(exercises.squat);
  const shallow = createLiveCoach(exercises.squat);
  const frame = (time, hipY, angle, thighRatio) => ({ time, angle, position: { hipY, span: .5, angle, thighRatio, depthValue: -.1 } });
  let walked;
  let squatted;
  for (let index = 0; index < 40; index += 1) {
    const low = index >= 15 && index < 25;
    walked = walk.push(low ? frame(index * step, .47, 164, .44) : frame(index * step, .4, 172, .5));
    squatted = shallow.push(low ? frame(index * step, .47, 150, .44) : frame(index * step, .4, 172, .5));
  }
  assert.equal(walked.count, 0);
  assert.equal(squatted.count, 1);
});
