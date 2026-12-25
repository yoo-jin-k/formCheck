// 로그인과 가입 입력 규칙이 서버와 같은지, 오류를 알맞게 구분하는지 확인합니다.
import assert from 'node:assert/strict';
import test from 'node:test';

import { describeAuthError, newPasswordError, passwordError, usernameError } from '../src/auth/rules.ts';

test('아이디와 비밀번호는 서버와 같은 규칙으로 검사한다', () => {
  for (const value of ['abcd', ' Admin_01 ', 'a'.repeat(20)]) assert.equal(usernameError(value), undefined, value);
  for (const value of ['', 'abc', 'a'.repeat(21), '한글아이디', 'a b c d', 'a-bcd']) assert.ok(usernameError(value), value);
  assert.ok(passwordError('1234567'));
  assert.equal(passwordError('12345678'), undefined);
  assert.ok(passwordError('a'.repeat(129)));
});

test('서버에 닿지 못한 경우에만 휴대폰에 보관하는 길을 안내한다', () => {
  assert.equal(describeAuthError({ status: 401, code: 'INVALID_CREDENTIALS' }).unreachable, false);
  assert.equal(describeAuthError({ status: 429, code: 'LOGIN_LOCKED' }).unreachable, false);
  assert.equal(describeAuthError({ status: 0, code: 'NETWORK' }).unreachable, true);
  assert.equal(describeAuthError({ status: 500, code: 'INTERNAL' }).unreachable, true);
  assert.match(describeAuthError({ status: 418, code: 'ETC' }).message, /서버에 문제/);
});

test('새 비밀번호는 아이디가 들어가거나 같은 글자만 반복하면 바로 알려 준다', () => {
  assert.ok(newPasswordError('my_squat01-pw', 'Squat01'));
  assert.ok(newPasswordError('abababab', 'someone'));
  assert.ok(newPasswordError('short', 'someone'));
  assert.equal(newPasswordError('lift-steady-42', 'someone'), undefined);
});

test('쉬운 비밀번호는 서버가 알려 준 이유에 맞춰 안내한다', () => {
  assert.match(describeAuthError({ status: 400, code: 'WEAK_PASSWORD', reason: 'common' }).message, /흔한 비밀번호/);
  assert.match(describeAuthError({ status: 400, code: 'WEAK_PASSWORD', reason: 'username' }).message, /아이디/);
  assert.match(describeAuthError({ status: 400, code: 'WEAK_PASSWORD', reason: 'pattern' }).message, /반복/);
  assert.match(describeAuthError({ status: 400, code: 'WEAK_PASSWORD' }).message, /흔한 비밀번호/);
  assert.match(describeAuthError({ status: 403, code: 'PASSWORD_MISMATCH', message: 'x' }).message, /비밀번호가 맞지 않아요/);
});
