// 세트 설정의 무게 입력과 안내 기준을 확인합니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import './core-alias.mjs';

const { equipmentFor, exerciseName, formatLoad, isHeavy, isRecordOf, isSuspiciousLoad, parseLoad } = await import('../src/workout/plan.ts');

test('무게 입력은 빈칸, 맨몸, 잘못된 값을 구분한다', () => {
  assert.equal(parseLoad('  '), null);
  assert.equal(parseLoad('0'), 0);
  assert.equal(parseLoad('62,5'), 62.5);
  assert.equal(parseLoad('1000'), 1000);
  for (const text of ['1000.5', '-5', '60.125', '육십']) assert.equal(parseLoad(text), undefined, text);
});

test('맨몸과 무게 미입력은 다르게 표시한다', () => {
  assert.deepEqual([equipmentFor('squat', 0), exerciseName({ exercise: 'squat', loadKg: 0 }), formatLoad(0)], ['맨몸', '맨몸 스쿼트', '맨몸']);
  assert.deepEqual([equipmentFor('squat', null), exerciseName({ exercise: 'squat', loadKg: null }), formatLoad(null)], ['바벨', '백스쿼트', '무게 미입력']);
});

test('맨몸 운동은 늘 맨몸으로, 덤벨 운동은 무게가 있을 때만 덤벨로 기록한다', () => {
  assert.deepEqual(['pushup', 'bridge'].map(key => equipmentFor(key, null)), ['맨몸', '맨몸']);
  assert.deepEqual([null, 0, 10].map(load => equipmentFor('lunge', load)), ['맨몸', '맨몸', '덤벨']);
  assert.equal(equipmentFor('calf', 12.5), '덤벨');
  assert.deepEqual(['힙 브리지', '글루트 브리지'].map(name => isRecordOf('bridge', name)), [true, true]);
  assert.equal(isRecordOf('lunge', '포워드 런지'), true);
});

test('지난 무게는 같은 운동의 기록에서만 찾는다', () => {
  assert.equal(exerciseName({ exercise: 'deadlift', loadKg: 60 }), '데드리프트');
  for (const name of ['백스쿼트', '맨몸 스쿼트']) assert.deepEqual([isRecordOf('squat', name), isRecordOf('deadlift', name)], [true, false]);
  assert.deepEqual([isRecordOf('squat', '데드리프트'), isRecordOf('deadlift', '데드리프트')], [false, true]);
});

test('무게 안내는 지난 최고 무게가 있을 때만 한다', () => {
  assert.equal(isHeavy(85, 100), true);
  assert.equal(isHeavy(80, 100), false);
  assert.equal(isSuspiciousLoad(600, 100), true);
  assert.equal(isSuspiciousLoad(130, 100), false);
  assert.equal(isHeavy(100, null) || isSuspiciousLoad(600, null), false);
});

test('벤치프레스 기록은 벤치프레스로만 찾고, 0kg이어도 이름이 바뀌지 않는다', () => {
  assert.equal(exerciseName({ exercise: 'bench', loadKg: 0 }), '벤치프레스');
  assert.deepEqual(['squat', 'deadlift', 'bench'].map(key => isRecordOf(key, '벤치프레스')), [false, false, true]);
});

test('종목 코드가 있는 기록은 이름이 아니라 코드로 같은 운동을 찾는다', () => {
  assert.deepEqual(['squat', 'deadlift', 'bench'].map(key => isRecordOf(key, '맨몸 스쿼트', 'squat')), [true, false, false]);
  // 이름 끝이 같아도 코드가 다르면 다른 운동입니다.
  assert.equal(isRecordOf('squat', '스쿼트', 'deadlift'), false);
});
