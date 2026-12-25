// 종목 분석 화면의 값 계산을 확인합니다. 세지 못한 값은 0이 아니라 null이어야 그래프에 빈칸으로 보입니다.
import './core-alias.mjs';

import assert from 'node:assert/strict';
import test from 'node:test';

const { exerciseGroups, exerciseTrend, workoutPoint } = await import('../src/workout/exerciseStats.ts');
const { nearestIndex, niceScale } = await import('../src/components/charts/chartScale.ts');

const rep = depth => ({ kind: '완료 반복', start: 0, end: 1, depth });
const set = (count, loadKg, depths = []) => ({ count, loadKg, equipment: loadKg ? '바벨' : '맨몸', events: depths.map(rep) });
const record = (id, day, exercise, sets) => ({ id, day, createdAt: `${day}T09:00:00.000Z`, exercise, source: '실시간 코칭', sets });

const records = [
  record('c', '2026-12-14', '백스쿼트', [set(5, 70, [.3, .3, .2, .3, .3]), set(null, 70)]),
  record('b', '2026-12-01', '백스쿼트', [set(5, 60), set(4, 65)]),
  record('a', '2026-08-01', '백스쿼트', [set(5, 50)]),
  record('d', '2026-12-10', '맨몸 스쿼트', [set(10, 0)]),
];
const today = new Date(2026, 11, 15);

test('하루 기록에서 최고 무게, 반복, 볼륨, 깊이 유지 비율을 계산하고 세지 못한 세트는 따로 센다', () => {
  const point = workoutPoint(records[0]);
  assert.equal(point.topLoadKg, 70);
  assert.equal(point.reps, 5);
  assert.equal(point.volumeKg, 350);
  // 다섯 반복 중 셋째가 첫 반복보다 20% 넘게 얕습니다.
  assert.equal(point.depthKeptPercent, 80);
  assert.equal(point.unmeasuredSets, 1);
});

test('맨몸 운동은 무게와 볼륨이 0이 아니라 없음이다', () => {
  const point = workoutPoint(records[3]);
  assert.equal(point.topLoadKg, null);
  assert.equal(point.volumeKg, null);
  assert.equal(point.depthKeptPercent, null);
});

test('기간 안의 기록만 날짜순으로 모으고 무게 변화를 계산한다', () => {
  const recent = exerciseTrend(records, '백스쿼트', '4w', today);
  assert.deepEqual(recent.points.map(point => point.id), ['b', 'c']);
  assert.equal(recent.bestLoadKg, 70);
  assert.equal(recent.loadChangeKg, 5);
  assert.equal(exerciseTrend(records, '백스쿼트', 'all', today).points.length, 3);
});

test('종목 목록은 최근에 한 종목이 앞에 온다', () => {
  assert.deepEqual(exerciseGroups(records).map(group => [group.name, group.workouts]), [['백스쿼트', 3], ['맨몸 스쿼트', 1]]);
});

test('그래프 눈금은 읽기 쉬운 값으로 넓히고 막대는 0에서 시작한다', () => {
  assert.deepEqual(niceScale([62.5, 70, null], true), { min: 0, max: 75, ticks: [0, 25, 50, 75] });
  const line = niceScale([60, 70], false);
  assert.ok(line.min <= 60 && line.max >= 70 && line.min > 0);
  assert.deepEqual(niceScale([null], false).ticks, [0, 1]);
  assert.equal(nearestIndex(95, 100, 4), 3);
  assert.equal(nearestIndex(-5, 100, 4), 0);
});
