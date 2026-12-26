import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises } from '../src/exercises.js';
import { summarize } from '../src/squat.js';

const sample = (time, position) => ({ time, position, angle: position.angle, reason: null });

test('pushup requires a plank start and return but reports depth independently', () => {
  const top = { hipY: -.4, span: .4, angle: 165, depthValue: 165, ready: true, aligned: true };
  const bottom = { hipY: -.29, span: .29, angle: 110, depthValue: 110, ready: false, aligned: true };
  assert.equal(summarize([sample(0, bottom), sample(1, top)], exercises.pushup).repetitions.length, 0);
  const frames = [sample(0, top), sample(.5, bottom), sample(1, { ...top, angle: 145, ready: false })];
  assert.equal(summarize(frames, exercises.pushup).repetitions.length, 0);
  frames.push(sample(1.25, top));
  const [rep] = summarize(frames, exercises.pushup).repetitions;
  assert.equal(rep.minimum, 110);
  assert.match(rep.feedback, /90° 초과/);
});

test('forward lunge requires a step and a return to the original stance', () => {
  const top = {
    hipY: .45, hipX: .48, span: .5, angle: 167, angles: [170, 167],
    ankles: [.47, .5], width: 100, height: 100, ready: true,
  };
  const down = { ...top, hipY: .57, angle: 65, angles: [65, 85], ready: false };
  const stationary = [sample(0, top), sample(.5, down), sample(1, top)];
  assert.equal(summarize(stationary, exercises.lunge).repetitions.length, 0);
  const steppingDown = { ...down, ankles: [.47, .73] };
  const remainsForward = { ...top, ready: false, ankles: steppingDown.ankles };
  const frames = [sample(0, top), sample(.5, steppingDown), sample(1, remainsForward)];
  assert.equal(summarize(frames, exercises.lunge).repetitions.length, 0);
  frames.push(sample(1.25, top));
  const [rep] = summarize(frames, exercises.lunge).repetitions;
  assert.equal(rep.minimum, 85);
  assert.match(rep.feedback, /앞다리 무릎 안쪽 각도 90° 이하/);
});

test('pushup counts repeated near-top returns and excludes the final incomplete attempt', () => {
  const upper = { hipY: -.50, span: .50, angle: 160, depthValue: 160, ready: true, aligned: true };
  const bottom = { ...upper, hipY: -.23, angle: 80, depthValue: 80, ready: false };
  const returned = { ...upper, hipY: -.46, span: .46, angle: 156 };
  const partial = { ...upper, hipY: -.47, angle: 130, ready: false };
  const frames = [
    sample(0, upper), sample(.5, bottom), sample(1, returned),
    sample(1.5, bottom), sample(2, returned),
    sample(2.5, bottom), sample(3, partial),
  ];
  assert.deepEqual(summarize(frames, exercises.pushup).repetitions.map(rep => rep.end), [1, 2]);
});

test('lunge requires a confirmed foot return after a short visibility gap', () => {
  const top = {
    hipY: .45, hipX: .48, span: .5, angle: 167, angles: [170, 167],
    ankles: [.47, .5], width: 100, height: 100, ready: true,
  };
  const bottom = {
    ...top, hipY: .57, angle: 85, angles: [110, 85],
    ankles: [.47, .73], ready: false,
  };
  const missing = time => ({
    time, position: null, angle: null, reason: 'joints_hidden', recoverable: true,
  });
  const initial = [sample(0, top), sample(.5, bottom), missing(.625), missing(.75)];
  assert.equal(summarize(initial, exercises.lunge).repetitions.length, 0);
  const recovered = summarize([...initial, sample(.875, top)], exercises.lunge);
  assert.equal(recovered.repetitions.length, 1);
  assert.equal(recovered.excluded.length, 1);
  assert.equal(summarize([...initial, missing(.875), sample(1, top)], exercises.lunge).repetitions.length, 0);
  assert.equal(summarize([
    ...initial.slice(0, 2),
    { ...missing(.625), reason: 'no_person', recoverable: false },
    sample(.75, top),
  ], exercises.lunge).repetitions.length, 0);
});

test('pushup completion accepts extension near the measured start even below 150 degrees', () => {
  const top = { hipY: -.45, span: .45, angle: 155.8, depthValue: 155.8, ready: true, aligned: true };
  const bottom = { hipY: -.19, span: .19, angle: 70, depthValue: 70, ready: false, aligned: true };
  const finish = { ...top, hipY: -.41, span: .41, angle: 148, ready: false };
  const frames = [sample(0, top), sample(.5, bottom), sample(1, finish)];
  assert.equal(summarize(frames, exercises.pushup).repetitions.length, 1);
  assert.equal(summarize([sample(0, top), sample(.5, bottom),
    sample(1, { ...finish, aligned: false })], exercises.pushup).repetitions.length, 0);
});

test('lunge can measure foot return with a far knee obscured', () => {
  const pose = [];
  const mark = (index, x, y, visibility = 1) => { pose[index] = { x, y, visibility }; };
  mark(11, .48, .20);
  mark(12, .51, .20);
  mark(23, .48, .40);
  mark(24, .51, .40);
  mark(25, .48, .60, .45);
  mark(26, .51, .60);
  mark(27, .48, .80);
  mark(28, .51, .80);
  const position = exercises.lunge.measure(pose, 100, 100);
  assert.equal(position.ready, true);
  assert.deepEqual(position.angles, [null, 180]);
  assert.ok(exercises.lunge.canReturn(position, position));
  pose[27].visibility = .45;
  assert.equal(exercises.lunge.measure(pose, 100, 100), null);
});

test('a short gap cannot carry a lunge candidate to a person at a different position', () => {
  const top = {
    hipY: .45, hipX: .48, span: .5, angle: 165, angles: [165, 170],
    ankles: [.47, .5], width: 100, height: 100, ready: true,
  };
  const bottom = {
    ...top, hipX: .62, hipY: .57, angle: 85, angles: [110, 85],
    ankles: [.47, .73], ready: false,
  };
  const gap = { time: .625, position: null, angle: null, reason: 'no_person', recoverable: true };
  const initial = [sample(0, top), sample(.5, bottom), gap];
  assert.equal(summarize([...initial, sample(.75, top)], exercises.lunge).repetitions.length, 1);
  assert.equal(summarize([
    ...initial, sample(.75, { ...top, hipX: .2 }),
  ], exercises.lunge).repetitions.length, 0);
});

test('squat counts a shallow lowering only when knee flexion accompanies it', () => {
  const position = (hipY, angle) => ({ hipY, span: .8, angle, depthValue: -.1 });
  const standing = position(.36, 161);
  const shallow = position(.445, 128);
  const cycle = point => [sample(0, standing), sample(.5, point), sample(1, standing)];
  assert.equal(summarize(cycle(shallow), exercises.squat).repetitions.length, 1);
  assert.equal(summarize(cycle({ ...shallow, angle: 146 }), exercises.squat).repetitions.length, 0);
  assert.equal(summarize(cycle(position(.42, 128)), exercises.squat).repetitions.length, 0);
});

test('floor bridge uses hip lift relative to the shoulder and waits for the hips to come down', () => {
  const makePose = y => {
    const pose = [];
    pose[11] = { x: .20, y: .72, visibility: 1 };
    pose[23] = { x: .40, y, visibility: 1 };
    pose[25] = { x: .62, y: .51, visibility: 1 };
    pose[27] = { x: .69, y: .76, visibility: 1 };
    return exercises.bridge.measure(pose, 640, 480);
  };
  const ground = makePose(.74);
  const raised = makePose(.59);
  assert.equal(ground.ready, true);
  assert.equal(raised.ready, false);
  // 골반이 이미 올라가고 있으면 제외하고 같은 높이에서 멈춘 경우에만 시작합니다.
  const elevated = makePose(.67);
  const cycle = [sample(0, elevated), sample(.5, raised), sample(1, ground)];
  assert.equal(summarize(cycle, exercises.bridge).repetitions.length, 0);
  cycle.splice(1, 0, sample(.125, elevated));
  assert.equal(summarize(cycle, exercises.bridge).repetitions.length, 1);
  const frames = [sample(0, ground), sample(.5, raised)];
  assert.equal(summarize(frames, exercises.bridge).repetitions.length, 0);
  assert.equal(summarize([...frames, sample(1, ground)], exercises.bridge).repetitions.length, 1);
});

test('calf raises count heel movement with a planted toe', () => {
  const measure = (heel, toeX = .62) => {
    const data = [];
    const put = (index, x, y) => { data[index] = { x, y, visibility: 1 }; };
    put(25, .50, .43);
    put(27, .51, heel - .09);
    put(29, .49, heel);
    put(31, toeX, .81);
    return exercises.calf.measure(data, 640, 480);
  };
  const flat = measure(.81);
  const raised = measure(.74);
  const base = [sample(0, flat), sample(.5, raised)];
  // 최고 상승량의 약 26%까지 내리면 복귀하고 43%가 남으면 아직 복귀하지 않았습니다.
  assert.equal(summarize([...base, sample(1, measure(.792))], exercises.calf).repetitions.length, 1);
  assert.equal(summarize([...base, sample(1, measure(.78))], exercises.calf).repetitions.length, 0);
  assert.equal(summarize([...base, sample(1, flat)], exercises.calf).repetitions.length, 1);
  assert.equal(summarize([sample(0, flat), sample(.5, measure(.74, .75)), sample(1, flat)], exercises.calf).repetitions.length, 0);
  // 내려놓은 뒤에도 뒤꿈치 관절이 조금 떠 보이는 경우(최고점의 약 15%)도 복귀로 셉니다.
  assert.equal(summarize([...base, sample(1, measure(.80))], exercises.calf).repetitions.length, 1);
});

test('exercises that do not stand up use their own cue when going past the first repetition', () => {
  for (const key of ['pushup', 'bridge', 'calf']) {
    assert.ok(exercises[key].deeperCue, key);
    assert.doesNotMatch(exercises[key].deeperCue, /일어서/);
  }
});

test('squat measurement includes torso lean from the visible shoulder and hip', () => {
  const joint = (x, y) => ({ x, y, visibility: .9 });
  const pose = [];
  // 오른쪽 어깨, 엉덩이, 무릎, 발목만 보이는 측면 자세입니다. 어깨가 엉덩이보다 앞쪽으로 나와 상체가 45도 기울었습니다.
  pose[12] = joint(.6, .3);
  pose[24] = joint(.5, .4);
  pose[26] = joint(.6, .5);
  pose[28] = joint(.5, .7);
  const position = exercises.squat.measure(pose, 100, 100, 90);
  assert.ok(Math.abs(position.torsoLean - 45) < 1e-9);
  pose[12] = { ...pose[12], visibility: .2 };
  assert.equal(exercises.squat.measure(pose, 100, 100, 90), null);
});

// 무릎 높이 차이만 바꾼 하강과 복귀입니다. 깊이와 무릎 각도는 스쿼트로 셀 수 있는 값입니다.
const loweringWithGap = gaps => [
  { time: 0, angle: 165, position: { hipY: .4, span: .5, kneeGap: .01 } },
  ...gaps.map((kneeGap, index) => ({ time: .3 + index * .1, angle: 95, position: { hipY: .52, span: .5, kneeGap } })),
  { time: 1.2, angle: 165, position: { hipY: .4, span: .5, kneeGap: .01 } },
];

test('squat excludes a lunge by the height difference between knees', () => {
  const lunge = summarize(loweringWithGap([.2, .4, .45, .45, .4, .3]), exercises.squat);
  assert.equal(lunge.repetitions.length, 0);
  assert.deepEqual(lunge.excluded, [{ start: 0, end: 1.2, reason: 'lunge_detected' }]);
});

test('squat still counts with oblique knees, a one-frame jump, or a hidden far knee', () => {
  for (const gaps of [[.1, .15, .15, .12], [.05, .5, .05, .05], [null, null, null, null]]) {
    assert.equal(summarize(loweringWithGap(gaps), exercises.squat).repetitions.length, 1, String(gaps));
  }
});
