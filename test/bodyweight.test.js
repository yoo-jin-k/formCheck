import assert from 'node:assert/strict';
import test from 'node:test';
import { exercises } from '../src/exercises.js';
import { holdReason } from '../src/hold-reasons.js';
import { createLiveCoach } from '../src/live-coach.js';
import { measurePose } from '../src/pose-frame.js';
import { summarize } from '../src/squat.js';
import { createSubjectSelector } from '../src/subject-selector.js';
import { importDraft, workoutsCsv } from '../src/workout-records.js';

const { jumpingjack, situp, sideplank } = exercises;
const point = (x, y) => ({ x, y, visibility: 1 });
const blank = () => Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
const frame = (rule, pose, time) => measurePose(pose, 1000, 1000, time, rule);

// 준비 자세와 정점, 복귀를 초 단위 시각으로 연결해 공용 계수기를 확인합니다.
function count(rule, start, peak, cycles, interval) {
  const frames = [frame(rule, start, 0)];
  for (let i = 0; i < cycles; i++) {
    frames.push(frame(rule, peak, (i + .5) * interval), frame(rule, start, (i + 1) * interval));
  }
  return summarize(frames, rule).repetitions.length;
}

// 정면에서 양쪽 손 높이와 발 간격을 따로 바꿉니다.
function jack(left, right, spread) {
  const pose = blank();
  for (const side of [0, 1]) {
    const sign = side ? 1 : -1;
    pose[11 + side] = point(.5 + sign * .1, .35);
    pose[15 + side] = point(.5 + sign * .2, side ? right : left);
    pose[23 + side] = point(.5 + sign * .06, .6);
    pose[27 + side] = point(.5 + sign * spread / 2, .9);
  }
  return pose;
}

test('점핑잭은 양팔과 발을 함께 벌렸다가 닫은 횟수만 셉니다', () => {
  const closed = jack(.6, .6, .1);
  const open = jack(.1, .1, .4);
  assert.equal(frame(jumpingjack, closed, 0).position.ready, true);
  assert.ok(frame(jumpingjack, open, 0).position.hipY >= 1);
  assert.equal(count(jumpingjack, closed, open, 5, .625), 5);
  assert.equal(count(jumpingjack, closed, open, 2, .375), 2);
  assert.equal(count(jumpingjack, closed, open, 2, .125), 0);
  for (const partial of [jack(.35, .35, .4), jack(.1, .6, .4), jack(.1, .1, .1)]) {
    assert.equal(count(jumpingjack, closed, partial, 3, .75), 0);
  }
  open[16].visibility = 0;
  assert.equal(frame(jumpingjack, open, 0).position, null);
});

// 골반을 중심으로 몸통만 회전해 바닥과의 각도(도)를 만듭니다.
function seated(degrees) {
  const pose = blank();
  const radians = degrees * Math.PI / 180;
  for (const side of [0, 1]) {
    pose[11 + side] = point(.5 - .3 * Math.cos(radians), .75 - .3 * Math.sin(radians));
    pose[23 + side] = point(.5, .75);
    pose[25 + side] = point(.65, .55);
    pose[27 + side] = point(.8, .8);
  }
  return pose;
}

test('윗몸일으키기는 앉은 사람을 계속 추적하고 크런치와 일어서기를 제외합니다', () => {
  const flat = seated(0);
  const top = seated(80);
  const selector = createSubjectSelector(situp);
  assert.equal(selector.select([flat], 1000, 1000, 0).length, 1);
  assert.equal(selector.select([top], 1000, 1000, .25)[0], top);
  assert.ok(Math.abs(frame(situp, top, 0).angle - 80) < .01);
  assert.equal(count(situp, flat, top, 4, 1.5), 4);
  assert.equal(count(situp, flat, seated(35), 3, 1), 0);
  const standing = jack(.6, .6, .1);
  standing[25] = point(.44, .75);
  standing[26] = point(.56, .75);
  assert.equal(frame(situp, standing, 0).position, null);
  assert.equal(summarize([flat, top, standing, top, flat].map((pose, i) => frame(situp, pose, i / 4)), situp).repetitions.length, 0);
});

// 아래쪽 다리가 어깨에서 발목까지 곧게 이어지고 팔꿈치로 바닥을 짚은 자세입니다.
function sideways() {
  const pose = blank();
  pose[11] = point(.2, .45);
  pose[12] = point(.2, .3);
  pose[23] = point(.5, .55);
  pose[24] = point(.5, .45);
  pose[25] = point(.65, .6);
  pose[27] = point(.8, .65);
  pose[13] = point(.2, .65);
  pose[15] = point(.4, .65);
  return pose;
}

test('사이드 플랭크는 아래팔과 손 지지를 허용하고 지지 누락과 엎드린 자세를 구별합니다', () => {
  const pose = sideways();
  const measure = () => frame(sideplank, pose, 0).position;
  assert.equal(measure().ready, true);
  pose[16] = point(.2, .65);
  assert.equal(measure().ready, false);
  pose[16].visibility = 0;
  pose[13].visibility = 0;
  pose[15] = point(.2, .65);
  assert.equal(measure().ready, true);
  pose[12].y = .45;
  assert.equal(sideplank.fault(measure()), holdReason.sideSupport);
  pose[12].y = .3;
  pose[15].y = .42;
  assert.equal(measure().ready, false);
  pose[15].visibility = 0;
  assert.equal(measure(), null);
});

test('사이드 플랭크는 준비 이후의 초를 재고 무릎을 대면 멈춥니다', () => {
  const coach = createLiveCoach(sideplank);
  const straight = sideways();
  const bent = sideways();
  bent[25].y = .75;
  assert.equal(sideplank.fault(frame(sideplank, bent, 0).position), holdReason.kneesBent);
  for (let i = 0; i < 16; i++) coach.push(frame(sideplank, bent, i / 8));
  assert.equal(coach.report().count, null);
  for (let i = 16; i < 56; i++) coach.push(frame(sideplank, straight, i / 8));
  assert.equal(coach.report().count, 4);
  for (let i = 56; i < 80; i++) coach.push(frame(sideplank, bent, i / 8));
  assert.equal(coach.report().count, 4);
  assert.equal(coach.report().events[0].message, holdReason.kneesBent);
});

test('새 운동 코드를 전송하고 버티기 기록의 초 단위를 내보냅니다', () => {
  for (const exerciseKey of ['jumpingjack', 'situp', 'sideplank']) {
    assert.equal(importDraft({ exerciseKey }).exerciseKey, exerciseKey);
  }
  assert.equal(importDraft({ exerciseKey: 'squat' }).exerciseKey, undefined);
  assert.match(workoutsCsv([{ exercise: '사이드 플랭크', sets: [{ count: 12 }] }]), /"초"$/);
});

test('사이드 플랭크 측정값이 없으면 지지 확인을 안내합니다', () => {
  assert.equal(sideplank.fault(null), holdReason.sideSupport);
});

test('점핑잭은 한 프레임만 발을 모아도 완전히 벌리고 복귀해야 셉니다', () => {
  const coach = createLiveCoach(jumpingjack);
  const closed = jack(.6, .6, .1);
  const open = jack(.1, .1, .4);
  for (const [index, pose] of [closed, open, closed, open].entries()) {
    coach.push(frame(jumpingjack, pose, index / 8));
  }
  assert.equal(coach.report().count, 1);
});

test('윗몸일으키기는 비스듬히 보이는 복귀와 짧은 가림을 허용하고 골반 이동은 끊습니다', () => {
  const flat = seated(21);
  flat[27].y = flat[28].y = .9;
  const top = seated(57);
  const moved = seated(21);
  for (const point of moved) point.x += .15;
  const frames = [flat, flat, seated(40), top, blank(), flat].map((pose, i) => frame(situp, pose, i / 8));
  const coach = createLiveCoach(situp);
  for (const sample of frames) coach.push(sample);
  assert.equal(coach.report().count, 1);
  assert.equal(summarize(frames, situp).repetitions.length, 1);
  frames[5] = frame(situp, moved, 5 / 8);
  assert.equal(summarize(frames, situp).repetitions.length, 0);
});

test('화면 위로 살짝 벗어난 손목은 같은 팔꿈치가 올라간 경우에만 인정합니다', () => {
  const closed = jack(.6, .6, .15);
  const peak = jack(-.03, .1, .4);
  peak[13] = point(.3, .2);
  assert.equal(count(jumpingjack, closed, peak, 1, .75), 1);
  peak[13].y = .35;
  assert.equal(frame(jumpingjack, peak, 0).position, null);
  peak[13].y = .2;
  peak[15].y = -.08;
  assert.equal(frame(jumpingjack, peak, 0).position, null);
});

test('윗몸일으키기는 등을 내릴 때만 무릎이 펴져도 연속 반복을 셉니다', () => {
  const resting = seated(5);
  const straight = seated(65);
  for (const pose of [resting, straight]) {
    for (const side of [0, 1]) pose[25 + side] = point(.65, .73);
  }
  const poses = [seated(28), seated(65), resting, seated(65), resting];
  const frames = poses.map((pose, index) => frame(situp, pose, index / 4));
  const coach = createLiveCoach(situp);
  for (const sample of frames) coach.push(sample);
  assert.equal(coach.report().count, 2);
  assert.equal(summarize(frames, situp).repetitions.length, 2);
  assert.equal(frame(situp, straight, 0).position, null);
});
