import assert from 'node:assert/strict';
import test from 'node:test';
import { dayKey, eventsWithRepetition, listWorkouts, loadPlan, repetitionEvent, savePlan, saveWorkout, workoutsCsv } from '../src/workout-records.js';
import { displayPoseStatus, livePoseStatus, playbackPoseStatus } from '../src/pose-status.js';
import { compareWorkoutSets, deleteRoutine, importDraft, listRoutines, nextSetCue, pendingImports, saveRoutine } from '../src/workout-records.js';

test('named routines preserve independent goals and the saved default', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const defaultPlan = { sets: 3, reps: 8 };
  const warmup = { sets: 2, reps: 5, restSeconds: 0 };
  const main = { sets: 4, reps: 10, restSeconds: 90 };
  savePlan(storage, defaultPlan);
  assert.equal(saveRoutine(storage, ' 준비 운동 ', warmup), '준비 운동');
  saveRoutine(storage, '본운동', main);
  assert.throws(() => saveRoutine(storage, '준비 운동', main), /이미 있습니다/);
  assert.throws(() => saveRoutine(storage, '  ', warmup), RangeError);
  assert.deepEqual(listRoutines(storage), [{ name: '준비 운동', plan: warmup }, { name: '본운동', plan: main }]);
  assert.deepEqual(loadPlan(storage), defaultPlan);
  assert.throws(() => saveRoutine(storage, '본운동', main, '준비 운동'), /이미 있습니다/);
  saveRoutine(storage, '준비 운동', main, '준비 운동');
  saveRoutine(storage, '가벼운 운동', warmup, '준비 운동');
  deleteRoutine(storage, '본운동');
  assert.throws(() => deleteRoutine(storage, '본운동'), /찾을 수 없습니다/);
  assert.deepEqual(listRoutines(storage), [{ name: '가벼운 운동', plan: warmup }]);
  assert.deepEqual(loadPlan(storage), defaultPlan);
});

test('set comparisons use workout day, keep sources separate and distinguish holds from warnings', () => {
  const live = { exercise: '맨몸 스쿼트', source: '실시간 코칭' };
  const later = { ...live, id: 'later', day: '2026-12-07', sets: [
    { count: null, events: [{ kind: '판단 보류' }] },
    { count: 0, equipment: '덤벨', loadKg: 12.5, events: [{ kind: '깊이 경고' }] },
  ] };
  const file = { ...live, id: 'file', day: '2026-12-06', source: '영상 분석', sets: [{ count: 4 }] };
  const earlier = { ...live, id: 'earlier', day: '2026-12-05', sets: [{ count: 3 }] };
  const result = compareWorkoutSets([later, file, earlier]);
  const [first, second] = result.get('later');
  assert.equal(result.get('file')[0].previous, undefined);
  assert.equal(result.get('file')[0].current.warnings, null);
  assert.equal(first.previous.count, 3);
  assert.equal(first.current.count, null);
  assert.equal(first.current.holds, 1);
  assert.match(nextSetCue(first), /관절/);
  assert.equal(second.previous, first.current);
  assert.equal(second.current.count, 0);
  assert.equal(second.current.warnings, 1);
  assert.equal(second.current.equipment, '덤벨 · 12.5 kg');
  assert.equal(second.previous.equipment, '기록 없음');
  assert.match(nextSetCue(second), /깊이/);
  assert.match(workoutsCsv([later]), /"덤벨","12.5"/);
});

test('sessions preserve their local workout day and all sets', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const date = new Date(2026, 11, 6, 1, 30);
  const draft = { exercise: '맨몸 스쿼트', source: '실시간 코칭', targetSets: 2, targetReps: 8,
    sets: [
      { count: 8, events: [{ kind: '깊이 경고', start: 1.25, end: 2.5, message: '깊이 확인' }] },
      { count: 7, events: [{ kind: '판단 보류', start: 3, end: 4, message: '다리 가림' }] },
    ] };
  const saved = saveWorkout(storage, draft, date);
  assert.equal(dayKey(date), '2026-12-06');
  assert.equal(saved.day, dayKey(date));
  assert.deepEqual(listWorkouts(storage)[0].sets, draft.sets);
  assert.match(workoutsCsv(listWorkouts(storage)), /"깊이 경고","1.25","2.50"/);
  assert.match(workoutsCsv(listWorkouts(storage)), /"판단 보류","3.00","4.00"/);
  draft.sets.length = 0;
  assert.equal(listWorkouts(storage)[0].sets.length, 2);
  assert.equal(saveWorkout(storage, draft, date, '2026-11-30').day, '2026-11-30');
  assert.throws(() => saveWorkout(storage, draft, date, '2026-02-30'), RangeError);
  assert.equal(listWorkouts(storage).length, 2);
});

test('pose status treats uncertain frames as hold and only judges a measured extremum', () => {
  assert.equal(livePoseStatus({ phase: 'active', warning: true, frameHeld: true }), 'hold');
  assert.equal(livePoseStatus({ phase: 'positioning' }), 'preparing');
  assert.equal(livePoseStatus({ phase: 'active', matched: true }), 'within');
  assert.equal(playbackPoseStatus({ reason: null }, { bottom: 2, assessment: 'outside' }, 2.1, .125), 'outside');
  assert.equal(playbackPoseStatus({ reason: null }, { bottom: 2, assessment: 'outside' }, 2.5, .125), 'measuring');
  const text = { textContent: '' };
  const badge = { dataset: {}, querySelector: () => text };
  displayPoseStatus(badge, 'outside', '첫 반복보다 깊음');
  assert.equal(text.textContent, '첫 반복보다 깊음');
  displayPoseStatus(badge, 'outside', '첫 반복보다 얕음');
  assert.equal(text.textContent, '첫 반복보다 얕음');
  displayPoseStatus(badge, 'hold', '첫 반복보다 얕음');
  assert.equal(text.textContent, '판단 보류');
});

test('history identifies completed repetitions and leaves ambiguous observations unnumbered', () => {
  const events = [
    { kind: '판단 보류', start: 0, end: 0 },
    { kind: '완료 반복', start: 1, end: 3 },
    { kind: '깊이 경고', start: 4.5, end: 6 },
    { kind: '완료 반복', start: 4, end: 6 },
    { kind: '판단 보류', start: 2.5, end: 4.5 },
    { kind: '깊이 경고', start: 7, end: 8 },
  ];
  assert.deepEqual(eventsWithRepetition(events).map(event => event.repetition),
    [undefined, 1, 2, 2, undefined, undefined]);
  const csv = workoutsCsv([{ sets: [{ count: 2, events }] }]);
  assert.match(csv, /"완료 판정 시각\(초\)"/);
  assert.match(csv, /"완료 반복","1.00","","","","","1","3.00"/);
  assert.match(csv, /"판단 보류","2.50","4.50","","","","",""/);
});

test('a saved set and repetition goal can be reused and invalid goals are rejected', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  assert.equal(loadPlan(storage), null);
  savePlan(storage, { sets: 4, reps: 12 });
  assert.deepEqual(loadPlan(storage), { sets: 4, reps: 12 });
  assert.throws(() => savePlan(storage, { sets: 0, reps: 12 }), RangeError);
  assert.deepEqual(loadPlan(storage), { sets: 4, reps: 12 });
  savePlan(storage, { sets: 2, reps: 5, restSeconds: 0 });
  assert.deepEqual(loadPlan(storage), { sets: 2, reps: 5, restSeconds: 0 });
  assert.throws(() => savePlan(storage, { sets: 2, reps: 5, restSeconds: 601 }), RangeError);
});

test('local records already in the account are not offered for import again', () => {
  const local = [
    { id: 'a', day: '2026-12-01', exercise: '맨몸 스쿼트', source: '실시간 코칭', sets: [], createdAt: '2026-12-01T00:00:00.000Z' },
    { id: 'b', day: '2026-12-02', exercise: '푸시업', source: '영상 분석', sets: [], createdAt: '2026-12-02T00:00:00.000Z', extra: 1 },
  ];
  const pending = pendingImports(local, [{ id: 'a' }]);
  assert.deepEqual(pending.map(record => record.id), ['b']);
  assert.equal(importDraft(pending[0]).extra, undefined);
  assert.equal(importDraft(pending[0]).createdAt, '2026-12-02T00:00:00.000Z');
  // 가져온 뒤 계정에서 지운 기록은 다시 제안하지 않습니다.
  assert.deepEqual(pendingImports(local, [], ['a', 'b']), []);
});

test('a completed repetition is stored with rounded metrics and without unmeasured values', () => {
  const rep = { start: 10.5, bottom: 11.25, end: 12, minimum: 87.345, depth: .16999, torsoLean: 31.26,
    assessment: 'within', feedback: '엉덩이 높이가 무릎 높이에 도달' };
  assert.deepEqual(repetitionEvent(rep, 10), {
    kind: '완료 반복', start: .5, end: 2, peak: 1.25, angle: 87.3, depth: .17, torsoLean: 31.3,
    assessment: 'within', message: '엉덩이 높이가 무릎 높이에 도달',
  });
  // 상체가 보이지 않아 측정하지 못한 기울기는 0으로 채우지 않고 항목을 생략합니다.
  const partial = repetitionEvent({ start: 0, bottom: .5, end: 1, minimum: null, depth: .12, torsoLean: null });
  assert.deepEqual(Object.keys(partial), ['kind', 'start', 'end', 'peak', 'depth']);
  const csv = workoutsCsv([{ sets: [{ count: 1, events: [repetitionEvent(rep, 10)] }] }]);
  assert.match(csv, /"정규화 깊이","상체 기울기\(°\)"/);
  assert.match(csv, /"0.170","31.3"/);
});

test('records saved under the old exercise names compare as the same exercise', () => {
  const record = (id, day, exercise) => ({ id, day, exercise, source: '영상 분석', sets: [{ count: 3, events: [] }] });
  const comparisons = compareWorkoutSets([record('old', '2026-12-01', '글루트 브리지'), record('new', '2026-12-02', '힙 브리지')]);
  assert.equal(comparisons.get('new')[0].previous.day, '2026-12-01');
});
