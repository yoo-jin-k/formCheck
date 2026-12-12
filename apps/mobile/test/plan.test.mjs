// 세트 설정의 무게 입력과 안내 기준을 확인합니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { equipmentFor, exerciseName, formatLoad, isHeavy, isSuspiciousLoad, parseLoad } from '../src/workout/plan.ts';

test('무게 입력은 빈칸, 맨몸, 잘못된 값을 구분한다', () => {
  assert.equal(parseLoad('  '), null);
  assert.equal(parseLoad('0'), 0);
  assert.equal(parseLoad('62,5'), 62.5);
  assert.equal(parseLoad('1000'), 1000);
  for (const text of ['1000.5', '-5', '60.125', '육십']) assert.equal(parseLoad(text), undefined, text);
});

test('맨몸과 무게 미입력은 다르게 표시한다', () => {
  assert.deepEqual([equipmentFor(0), exerciseName(0), formatLoad(0)], ['맨몸', '맨몸 스쿼트', '맨몸']);
  assert.deepEqual([equipmentFor(null), exerciseName(null), formatLoad(null)], ['바벨', '백스쿼트', '무게 미입력']);
});

test('무게 안내는 지난 최고 무게가 있을 때만 한다', () => {
  assert.equal(isHeavy(85, 100), true);
  assert.equal(isHeavy(80, 100), false);
  assert.equal(isSuspiciousLoad(600, 100), true);
  assert.equal(isSuspiciousLoad(130, 100), false);
  assert.equal(isHeavy(100, null) || isSuspiciousLoad(600, null), false);
});
