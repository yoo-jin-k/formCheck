import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises } from '../src/exercises.js';
import { summarize } from '../src/squat.js';
import { createLiveCoach } from '../src/live-coach.js';

const frame = (time, hipY = .36, angle = 160) => ({
  time, angle, position: { hipY, span: .75, angle, depthValue: -.1 },
});
const missing = time => ({ time, angle: null, reason: 'no_person' });

test('live coaching waits for standing and compares completed repetitions to the first', () => {
  const coach = createLiveCoach();
  assert.equal(coach.push(frame(0, .5, 110)).phase, 'positioning');
  coach.push(frame(.125));
  coach.push(frame(.375));
  assert.equal(coach.push(frame(.625)).phase, 'active');
  coach.push(frame(.875, .45, 125));
  coach.push(frame(1, .54, 90));
  const first = coach.push(frame(1.25));
  assert.equal(first.count, 1);
  assert.match(first.cue, /기준 깊이/);
  coach.push(frame(1.5, .43, 126));
  coach.push(frame(1.625, .46, 120));
  const second = coach.push(frame(1.875));
  assert.equal(second.count, 2);
  // 얕은 반복도 셌다는 사실을 먼저 알려 집계 실패로 오해하지 않게 합니다.
  assert.match(second.cue, /^2회째 셌어요\. 첫 반복보다 조금 얕아요/);
  assert.equal(second.warning, true);
  assert.equal(second.warningReason, '첫 반복보다 얕음');
  assert.equal(second.highlightDepth, false);
});

test('occlusion emits one hold and discards an unfinished repetition', () => {
  const coach = createLiveCoach();
  coach.push(frame(0));
  coach.push(frame(.25));
  coach.push(frame(.5));
  coach.push(frame(.75, .54, 90));
  coach.push(missing(.875));
  coach.push(missing(1.125));
  assert.equal(coach.push(missing(1.25)).phase, 'holding');
  assert.equal(coach.push(missing(1.375)).held, 1);
  assert.equal(coach.push(frame(1.5, .46, 120)).count, 0);
  coach.push(frame(1.625));
  coach.push(frame(1.875));
  const resumed = coach.push(frame(2.125));
  assert.equal(resumed.count, 0);
  assert.equal(resumed.phase, 'active');
});

test('coach can cue a sustained deeper squat before the repetition finishes', () => {
  const coach = createLiveCoach();
  coach.push(frame(0));
  coach.push(frame(.25));
  coach.push(frame(.5));
  coach.push(frame(.75, .49, 105));
  coach.push(frame(1));
  const deep = time => frame(time, .56, 80);
  assert.doesNotMatch(coach.push(deep(1.25)).cue, /이제 일어서/);
  const warned = coach.push(deep(1.5));
  assert.match(warned.cue, /이제 일어서/);
  assert.equal(warned.warning, true);
  assert.equal(warned.warningReason, '첫 반복보다 깊음');
  assert.equal(warned.highlightDepth, true);
  const returned = coach.push(frame(1.625, .48, 132));
  assert.equal(returned.warning, false);
  assert.equal(returned.warningReason, undefined);
  assert.equal(returned.highlightDepth, false);
  assert.equal(warned.count, 1);
});

test('live coaching saves the same repetition metrics as video analysis', () => {
  const coach = createLiveCoach();
  coach.push(frame(5));
  coach.push(frame(5.25));
  coach.push(frame(5.5));
  coach.push(frame(5.75, .45, 125));
  coach.push(frame(6, .54, 90));
  coach.push(frame(6.25));
  const [rep] = coach.report().events.filter(event => event.kind === '완료 반복');
  // 시각은 세트 첫 프레임(5초)을 0으로 삼고, 깊이는 (.54 - .36) / .75입니다.
  assert.equal(rep.peak, 1);
  assert.equal(rep.angle, 90);
  assert.equal(rep.depth, .24);
  assert.equal(rep.assessment, 'outside');
});

test('a repetition leaning further than the first is cued after depth checks', () => {
  const coach = createLiveCoach();
  const lean = (time, hipY, angle, torsoLean) => ({
    time, angle, position: { hipY, span: .75, angle, depthValue: -.1, torsoLean },
  });
  coach.push(frame(0));
  coach.push(frame(.25));
  coach.push(frame(.5));
  coach.push(lean(.75, .45, 125, 20));
  coach.push(lean(1, .54, 90, 25));
  assert.equal(coach.push(frame(1.25)).leanIncreased, false);
  coach.push(lean(1.5, .45, 125, 30));
  coach.push(lean(1.75, .54, 90, 36));
  const second = coach.push(frame(2));
  assert.equal(second.count, 2);
  assert.equal(second.leanIncreased, true);
  assert.equal(second.warning, false);
  assert.match(second.cue, /상체 각도를 유지/);
});

test('a countdown follows posture without counting repetitions and reports the current depth', () => {
  const coach = createLiveCoach();
  coach.push(frame(0));
  coach.push(frame(.25));
  assert.equal(coach.push(frame(.5)).phase, 'active');
  const countdown = { counting: false };
  coach.push(frame(.75, .45, 125), countdown);
  assert.ok(coach.push(frame(1, .54, 90), countdown).currentDepth > 0);
  const ignored = coach.push(frame(1.25), countdown);
  assert.equal(ignored.count, 0);
  assert.equal(ignored.currentDepth, 0);
  assert.equal(ignored.targetDepth, undefined);
  coach.push(frame(1.5, .45, 125));
  coach.push(frame(1.75, .54, 90));
  assert.equal(coach.push(frame(2)).count, 1);
  assert.equal(coach.report().events.length, 1);
});

// 카메라 높이(m)와 거리(m)로 사람의 위치를 흉내 냅니다. bend는 0이 선 자세, 1이 앉은 자세입니다.
function person(time, distance, bend, cameraHeight) {
  const scale = 1 / (1.15 * distance);
  const project = height => .5 - (height - cameraHeight) * scale;
  const [shoulder, hip, knee, ankle] = [1.42 - .5 * bend, .95 - .4 * bend, .51 - .05 * bend, .08].map(project);
  return {
    time, angle: 172 - 85 * bend,
    position: { hipY: hip, span: ankle - shoulder, depthValue: hip - knee, thighRatio: (knee - hip) / (ankle - hip) },
  };
}

// 서기, 걷기, 스쿼트를 시간 순서대로 넣습니다. 프레임 간격은 휴대폰과 비슷한 0.07초입니다.
function walker(coach, cameraHeight) {
  let time = 0;
  const push = (distance, bend = 0) => coach.push(person(time += .07, distance, bend, cameraHeight));
  return {
    stand(distance, seconds) { for (let t = 0; t < seconds; t += .07) push(distance); },
    walk(from, to, seconds) { for (let t = 0; t < seconds; t += .07) push(from + (to - from) * t / seconds); },
    squat(distance, times) {
      for (let step = 0; step < times * 36; step += 1) push(distance, Math.max(0, Math.sin(Math.PI * (step % 36) / 30)));
    },
  };
}

for (const cameraHeight of [.1, .4, .9, 1.2]) {
  test(`카메라 높이 ${cameraHeight}m에서 왕복 이동은 영상에서도 제외하고 뒤이은 스쿼트만 센다`, () => {
    const samples = [];
    const body = walker({ push: sample => samples.push(sample) }, cameraHeight);
    body.stand(1.8, 1);
    body.walk(1.8, 2.8, 1);
    body.walk(2.8, 1.8, 1);
    body.stand(1.8, 1);
    assert.equal(summarize(samples, exercises.squat).repetitions.length, 0);
    body.squat(1.8, 2);
    assert.equal(summarize(samples, exercises.squat).repetitions.length, 2);
  });

  test(`walking near a camera at ${cameraHeight}m neither counts nor blocks later squats`, () => {
    const coach = createLiveCoach();
    const body = walker(coach, cameraHeight);
    // 휴대폰 앞에서 준비가 끝난 뒤 자리로 물러났다가, 다시 다녀옵니다.
    body.stand(1.8, 1);
    body.walk(1.8, 2.8, 2);
    body.walk(2.8, 2, 1.5);
    body.walk(2, 2.8, 1.5);
    body.stand(2.8, 1);
    assert.equal(coach.read().count, 0);
    assert.equal(coach.read().reacquiring, false, '걸었다고 준비 자세를 다시 요구하지 않는다');
    body.squat(2.8, 3);
    body.stand(2.8, .7);
    assert.equal(coach.read().count, 3);
    assert.equal(coach.read().warning, false, '걸은 움직임이 깊이 기준이 되지 않는다');
  });
}

// 실제 측면 영상의 얕은 세 번째 스쿼트에서 잰 값입니다. 내려가기 시작할 때 허벅지 비율이 함께 줄어듭니다.
test('a shallow side squat counts even when the thigh folds before the repetition is detected', () => {
  const coach = createLiveCoach();
  const samples = [];
  const measured = (time, hipY, angle, thighRatio) => {
    const sample = { time, angle, position: { hipY, span: .79, angle, thighRatio, torsoLean: 5 } };
    samples.push(sample);
    coach.push(sample);
  };
  for (let time = 0; time <= .6; time += .1) measured(time, .37, 158, .49);
  const squat = [
    [.67, .362, 158, .484], [.73, .3765, 150, .462], [.8, .3906, 141, .453], [.87, .4219, 128, .448],
    [.93, .4399, 123, .426], [1, .4398, 123, .426], [1.07, .4378, 123, .429], [1.13, .4219, 127, .444],
    [1.2, .3868, 139, .436], [1.27, .3797, 150, .481], [1.33, .3686, 158, .480],
  ];
  for (const values of squat) measured(...values);
  assert.equal(summarize(samples, exercises.squat).repetitions.length, 1);
  assert.equal(coach.read().count, 1);
});

test('brief landmark glitches keep the repetition in progress and do not ask to stand again', () => {
  const coach = createLiveCoach();
  coach.push(frame(0));
  coach.push(frame(.25));
  coach.push(frame(.5));
  let time = .5;
  for (let rep = 0; rep < 3; rep += 1) {
    coach.push(frame(time += .1, .45, 125));
    assert.equal(coach.push(missing(time += .1)).reacquiring, false);
    coach.push(missing(time += .1));
    coach.push(frame(time += .1, .54, 90));
    coach.push(missing(time += .1));
    coach.push(frame(time += .1));
  }
  assert.equal(coach.read().count, 3);
  assert.equal(coach.read().held, 0);
});

test('a lunge is announced once, never counted, and the next squat still counts', () => {
  const coach = createLiveCoach();
  const at = (time, hipY, angle, kneeGap) => {
    const sample = frame(time, hipY, angle);
    return { ...sample, position: { ...sample.position, kneeGap } };
  };
  for (const time of [0, .25, .5]) coach.push(at(time, .36, 160, .01));
  coach.push(at(.75, .5, 100, .3));
  coach.push(at(.9, .54, 90, .45));
  const lunging = coach.push(at(1.05, .54, 90, .45));
  assert.match(lunging.cue, /런지로 보여서 세지 않아요/);
  assert.equal(lunging.holdReason, 'lunge_detected');
  coach.push(at(1.2, .5, 100, .3));
  const stood = coach.push(at(1.4, .36, 160, .01));
  assert.equal(stood.count, 0);
  assert.equal(stood.held, 1);
  // 안내는 일어선 뒤에도 남아 있어야 읽을 수 있습니다.
  assert.match(stood.cue, /두 발을 나란히/);
  coach.push(at(1.65, .5, 100, .05));
  coach.push(at(1.9, .54, 90, .05));
  const squat = coach.push(at(2.2, .36, 160, .01));
  assert.equal(squat.count, 1);
  assert.equal(squat.warning, false);
  const { events } = coach.report();
  assert.deepEqual(events.map(event => event.kind), ['판단 보류', '완료 반복']);
  assert.equal(events[0].message, 'lunge_detected');
});
