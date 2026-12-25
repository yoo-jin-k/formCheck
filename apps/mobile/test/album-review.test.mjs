// 앨범 영상과 함께 저장하는 구간 정보 파일을 쓰고 다시 읽는 과정을 확인합니다.
import './core-alias.mjs';

import assert from 'node:assert/strict';
import test from 'node:test';

const { parseAlbumReview, toAlbumReview } = await import('../src/workout/albumReview.ts');

const review = {
  repetitions: [
    { number: 1, start: 2, end: 4, clip: { start: 1.5, end: 4.5 }, angle: 82, depthRatio: 1, shallow: false, deep: false },
    { number: 2, start: 5, end: 7, clip: { start: 4.5, end: 7.5 }, angle: 110, depthRatio: 0.7, shallow: true, deep: false },
  ],
  holds: [{ start: 8, end: 9, clip: { start: 7.5, end: 9.5 }, label: '몸이 화면 밖으로 나감' }],
  firstConcern: 2,
};
const size = { width: 720, height: 1280 };

test('저장한 구간 정보를 그대로 다시 읽는다', () => {
  const parsed = parseAlbumReview(toAlbumReview(review, 12, size));
  assert.deepEqual(parsed, { ...review, duration: 12, videoSize: size });
});

test('측정하지 못한 각도와 깊이는 null로 남는다', () => {
  const unmeasured = { ...review.repetitions[0], angle: null, depthRatio: null };
  const parsed = parseAlbumReview(toAlbumReview({ ...review, repetitions: [unmeasured], firstConcern: null }, 12, size));
  assert.equal(parsed.repetitions[0].angle, null);
  assert.equal(parsed.repetitions[0].depthRatio, null);
  assert.equal(parsed.firstConcern, null);
});

test('파일이 없거나 망가졌으면 구간 없이 영상만 보이게 null을 돌려준다', () => {
  assert.equal(parseAlbumReview(null), null);
  assert.equal(parseAlbumReview('{'), null);
  assert.equal(parseAlbumReview('[]'), null);
  const good = JSON.parse(toAlbumReview(review, 12, size));
  const broken = [
    { ...good, version: 2 },
    { ...good, duration: -1 },
    { ...good, videoSize: { width: 0, height: 1280 } },
    { ...good, repetitions: [{ ...good.repetitions[0], clip: { start: 'a', end: 1 } }] },
    { ...good, repetitions: [{ ...good.repetitions[0], shallow: 'yes' }] },
    { ...good, holds: [{ ...good.holds[0], label: 3 }] },
    { ...good, holds: Array.from({ length: 501 }, () => good.holds[0]) },
  ];
  for (const item of broken) assert.equal(parseAlbumReview(JSON.stringify(item)), null, JSON.stringify(item).slice(0, 80));
});

test('없는 반복을 가리키는 처음 보여 줄 반복은 버린다', () => {
  const parsed = parseAlbumReview(toAlbumReview({ ...review, firstConcern: 9 }, 12, size));
  assert.equal(parsed.firstConcern, null);
});
