import assert from 'node:assert/strict';
import test from 'node:test';

import { createSubjectSelector } from '../src/subject-selector.js';

// 어깨와 골반만 채운 사람입니다. x는 가로 위치, size는 몸통 길이이며 화면은 100x100으로 봅니다.
function person(x, size, visibility = 1) {
  const pose = [];
  for (const index of [11, 12]) pose[index] = { x, y: .5 - size, visibility };
  for (const index of [23, 24]) pose[index] = { x, y: .5, visibility };
  return pose;
}

const at = (selector, time, ...people) => selector.select(people, 100, 100, time);

test('a smaller person behind is ignored and the exerciser is followed in any detection order', () => {
  const selector = createSubjectSelector();
  const exerciser = person(.5, .3);
  const behind = person(.7, .15);
  assert.deepEqual(at(selector, 0, behind, exerciser), [exerciser]);
  assert.deepEqual(at(selector, .07, exerciser, behind), [exerciser]);
});

test('people of a similar size at the start stay ambiguous', () => {
  const selector = createSubjectSelector();
  assert.equal(at(selector, 0, person(.3, .3), person(.7, .28)).length, 2);
});

test('a person walking close to the camera later does not replace the exerciser', () => {
  const selector = createSubjectSelector();
  const exerciser = person(.5, .3);
  at(selector, 0, exerciser);
  const passer = person(.9, .45);
  assert.deepEqual(at(selector, .07, passer, exerciser), [exerciser]);
});

test('a bystander is not measured while the exerciser is hidden, and the exerciser is found again', () => {
  const selector = createSubjectSelector();
  const behind = person(.8, .15);
  const neighbour = person(.9, .3);
  at(selector, 0, person(.5, .3), behind);
  assert.deepEqual(at(selector, .3, neighbour), [], '잠깐 가려진 동안 옆 사람으로 넘어가지 않는다');
  assert.deepEqual(at(selector, 3, behind), [], '오래 안 보여도 뒤의 작은 사람을 세지 않는다');
  const returned = person(.4, .3);
  assert.deepEqual(at(selector, 4, behind, returned), [returned]);
});

test('the exerciser can be chosen again after moving away for a long time or resetting', () => {
  const selector = createSubjectSelector();
  at(selector, 0, person(.5, .3));
  const farther = person(.2, .15);
  assert.deepEqual(at(selector, 11, farther), [farther]);
  selector.reset();
  const other = person(.9, .1);
  assert.deepEqual(at(selector, 11.1, other), [other]);
});

test('before a set starts the largest person is chosen again on every frame', () => {
  const selector = createSubjectSelector();
  const behind = person(.8, .15);
  const exerciser = person(.5, .3);
  const search = (time, ...people) => selector.select(people, 100, 100, time, { searching: true });
  assert.deepEqual(search(0, behind), [behind]);
  assert.deepEqual(search(.07, behind, exerciser), [exerciser]);
  assert.deepEqual(at(selector, .14, behind, exerciser), [exerciser]);
});

test('an upside-down estimate does not move the followed position', () => {
  const selector = createSubjectSelector();
  const exerciser = person(.5, .3);
  at(selector, 0, exerciser);
  const inverted = person(.5, .3);
  for (const index of [23, 24]) inverted[index] = { x: .5, y: .1, visibility: 1 };
  for (const index of [11, 12]) inverted[index] = { x: .5, y: .4, visibility: 1 };
  at(selector, .07, inverted);
  assert.deepEqual(at(selector, .14, exerciser), [exerciser]);
});
