import assert from 'node:assert/strict';
import test from 'node:test';
import { createLiveCoach } from '../src/live-coach.js';

const frame = (time, hipY = .36, angle = 160) => ({
  time, angle, position: { hipY, span: .75, angle, depthValue: -.1 },
});
const missing = time => ({ time, angle: null, reason: '사람 미검출' });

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
