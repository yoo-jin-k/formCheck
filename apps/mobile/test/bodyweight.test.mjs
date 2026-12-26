import assert from 'node:assert/strict';
import test from 'node:test';
import './core-alias.mjs';

const { exerciseInfo, countUnit } = await import('../src/workout/exerciseInfo.ts');
const { isRecordOf, takesLoad, defaultTarget, equipmentFor } = await import('../src/workout/plan.ts');

test('맨몸 운동 세 종목의 촬영 방향, 기록 단위와 기구를 확인합니다', () => {
  for (const [key, title, setup, unit] of [
    ['jumpingjack', '점핑잭', 'front', '회'],
    ['situp', '윗몸일으키기', 'floor', '회'],
    ['sideplank', '사이드 플랭크', 'floor', '초'],
  ]) {
    assert.equal(exerciseInfo[key].title, title);
    assert.equal(exerciseInfo[key].cameraSetup, setup);
    assert.equal(countUnit(key), unit);
    assert.equal(takesLoad(key), false);
    assert.equal(equipmentFor(key, 0), '맨몸');
    assert.equal(isRecordOf(key, title), true);
  }
  assert.equal(defaultTarget('sideplank'), 30);
  assert.equal(isRecordOf('plank', '사이드 플랭크'), false);
  assert.equal(isRecordOf('sideplank', '플랭크'), false);
});
