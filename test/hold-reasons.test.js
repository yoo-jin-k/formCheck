import assert from 'node:assert/strict';
import test from 'node:test';
import { holdReason, holdReasonGuide, holdReasonLabel, joinHoldReasons } from '../src/hold-reasons.js';
import { createLiveCoach } from '../src/live-coach.js';
import { createVoiceCues } from '../src/voice-cues.js';
import { eventMessage, workoutsCsv } from '../src/workout-records.js';

test('every reason code has screen wording', () => {
  for (const code of Object.values(holdReason)) {
    const guide = holdReasonGuide(code);
    assert.ok(guide.label && guide.title && guide.description, code);
  }
  assert.equal(holdReasonGuide(null), undefined);
  assert.equal(holdReasonGuide('toString'), undefined);
});

test('stored codes become labels while older Korean records stay readable', () => {
  assert.equal(holdReasonLabel(joinHoldReasons(['no_person', 'joints_hidden'])), '사람이 보이지 않음 / 관절이 가려지거나 잘림');
  assert.equal(holdReasonLabel('여러 사람 감지 / 사람 미검출'), '여러 사람 감지 / 사람 미검출');
  assert.equal(holdReasonLabel(undefined), '');
  // 보류가 아닌 관찰의 문구는 그대로 둡니다.
  assert.equal(eventMessage({ kind: '깊이 경고', message: '첫 반복보다 얕음' }), '첫 반복보다 얕음');
  const csv = workoutsCsv([{ sets: [{ count: 0, events: [{ kind: '판단 보류', start: 1, end: 2, message: 'no_person' }] }] }]);
  assert.match(csv, /사람이 보이지 않음/);
  assert.doesNotMatch(csv, /no_person/);
});

test('the coach stores the reason code and the voice follows it', () => {
  const coach = createLiveCoach();
  coach.push({ time: 0, angle: null, reason: 'multiple_people' });
  const state = coach.push({ time: .36, angle: null, reason: 'multiple_people' });
  assert.equal(state.holdReason, 'multiple_people');
  assert.equal(state.cue, '한 사람만 나오게 해 주세요.');
  assert.equal(coach.report().events[0].message, 'multiple_people');
  const voice = createVoiceCues({ getMode: () => 'full', targetReps: 8 });
  assert.equal(voice.next(state, .36), '한 사람만 화면에 나오게 해 주세요');
});
