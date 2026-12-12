import assert from 'node:assert/strict';
import test from 'node:test';
import { countWord, createVoiceCues, finishCue, loadVoiceMode, restCue, saveVoiceMode } from '../src/voice-cues.js';
import { createSpeaker } from '../src/speech.js';

const state = (changes = {}) => ({
  phase: 'active', count: 0, held: 0, warning: false, highlightDepth: false, reacquiring: false,
  leanIncreased: false, ...changes,
});

test('counts are read in Korean words and the goal is announced in every spoken mode', () => {
  assert.equal(countWord(3), '셋');
  assert.equal(countWord(12), '12');
  let mode = 'count';
  const voice = createVoiceCues({ getMode: () => mode, targetReps: 2 });
  assert.equal(voice.next(state({ phase: 'positioning' }), 0), null);
  // 횟수 모드는 준비 안내와 자세 안내를 읽지 않습니다.
  assert.equal(voice.next(state(), 1), null);
  assert.equal(voice.next(state({ count: 1 }), 2), '하나');
  assert.equal(voice.next(state({ count: 2 }), 3), '둘. 목표 2회를 채웠어요');
  mode = 'off';
  assert.equal(voice.next(state({ count: 3 }), 4), null);
});

test('full guidance adds one form cue per repetition with depth before torso lean', () => {
  const voice = createVoiceCues({ getMode: () => 'full', targetReps: 8 });
  voice.next(state({ phase: 'positioning' }), 0);
  assert.match(voice.next(state(), 1), /복압을 잡은 뒤 시작/);
  assert.equal(voice.next(state({ count: 1 }), 2), '하나. 이 깊이를 기준으로 할게요');
  assert.equal(voice.next(state({ count: 2 }), 3), '둘');
  assert.equal(voice.next(state({ count: 3, warning: true, warningReason: '첫 반복보다 얕음', leanIncreased: true }), 4),
    '셋. 조금 더 앉아 주세요');
  assert.equal(voice.next(state({ count: 4, leanIncreased: true }), 5), '넷. 상체 각도를 유지해 보세요');
  assert.equal(voice.next(state({ count: 4, highlightDepth: true }), 6), '이제 일어서세요');
});

test('holds and resumes are spoken once without repeating the same line too often', () => {
  const voice = createVoiceCues({ getMode: () => 'full', targetReps: 8 });
  voice.next(state({ phase: 'positioning' }), 0);
  voice.next(state(), 1);
  assert.equal(voice.next(state({ phase: 'holding', held: 1, reacquiring: true }), 2), '몸 전체가 화면에 보이게 해 주세요');
  assert.equal(voice.next(state({ held: 1 }), 3), '다시 확인했어요. 이어서 하세요');
  // 4초 안에 같은 보류가 다시 생기면 읽지 않고, 그 뒤에는 다시 읽습니다.
  assert.equal(voice.next(state({ held: 2, reacquiring: true }), 4), null);
  assert.equal(voice.next(state({ held: 3, reacquiring: true }), 7), '몸 전체가 화면에 보이게 해 주세요');
});

test('rest cues and the saved mode fall back safely', () => {
  assert.equal(restCue('count', 10), '휴식 10초 남았어요');
  assert.match(restCue('full', 0), /휴식이 끝났어요/);
  assert.equal(restCue('off', 10), null);
  assert.equal(restCue('full', 9), null);
  assert.equal(finishCue('count'), '오늘 운동을 마쳤어요');
  assert.equal(finishCue('off'), null);
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(loadVoiceMode(storage), 'full');
  saveVoiceMode(storage, 'count');
  assert.equal(loadVoiceMode(storage), 'count');
  assert.throws(() => saveVoiceMode(storage, 'loud'), RangeError);
  values.set('formcheck.voice-mode.v1', 'loud');
  assert.equal(loadVoiceMode(storage), 'full');
  assert.equal(loadVoiceMode({ getItem() { throw new Error('blocked'); } }), 'full');
});

test('the speaker interrupts older lines and prefers a Korean voice', () => {
  const calls = [];
  const korean = { lang: 'ko-KR' };
  const synth = {
    getVoices: () => [{ lang: 'en-US' }, korean],
    cancel: () => calls.push('cancel'),
    speak: item => calls.push(item),
  };
  class Utterance { constructor(text) { this.text = text; } }
  const speaker = createSpeaker(synth, Utterance);
  speaker.speak('하나');
  speaker.speak('');
  assert.equal(calls[0], 'cancel');
  assert.equal(calls[1].text, '하나');
  assert.equal(calls[1].lang, 'ko-KR');
  assert.equal(calls[1].voice, korean);
  assert.equal(calls.length, 2);
  speaker.unlock();
  assert.equal(calls[2].volume, 0);
  const missing = createSpeaker(undefined, undefined);
  assert.equal(missing.supported, false);
  missing.speak('하나');
  missing.stop();
});
