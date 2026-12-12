// 화면에 쓰는 날짜 계산을 확인합니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { formatKoreanDate, getWeekDays, parseDay } from '../src/utils/dates.ts';

test('한 주는 월요일에 시작하고 달이 바뀌어도 이어진다', () => {
  // 2026년 11월 1일은 일요일이라 그 주는 10월 26일 월요일에 시작합니다.
  const days = getWeekDays(new Date(2026, 10, 1));
  assert.deepEqual(days.map(day => day.name), ['월', '화', '수', '목', '금', '토', '일']);
  assert.deepEqual(days.map(day => day.date.getDate()), [26, 27, 28, 29, 30, 31, 1]);
  assert.deepEqual(days.map(day => day.isToday), [false, false, false, false, false, false, true]);
});

test('기록 날짜는 현지 날짜로 읽는다', () => {
  assert.equal(formatKoreanDate(parseDay('2026-12-12')), '12월 12일 토요일');
});
