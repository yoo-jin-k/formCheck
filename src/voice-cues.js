// 실시간 코칭 상태 변화에서 음성으로 읽을 문장을 고릅니다.
// 화면, 브라우저 음성 기능, 저장소에 직접 접근하지 않아 앱에서도 그대로 쓸 수 있습니다.
// 카메라로 판정하지 않는 항목(복압, 허리 굽힘)은 판정처럼 말하지 않고 시작 전 알림으로만 읽습니다.
import { holdReasonGuide } from './hold-reasons.js';

export const voiceModes = ['off', 'count', 'full'];
const defaultMode = 'full';
const storageKey = 'formcheck.voice-mode.v1';
// 같은 문장을 이 시간(초) 안에 다시 읽지 않습니다. 횟수는 매번 읽습니다.
const repeatSeconds = 4;
const numberWords = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
// 버틴 시간을 재는 운동은 매초 읽으면 시끄러우므로 이 간격(초)마다 읽습니다.
const holdAnnounceSeconds = 10;

// 열까지는 구령처럼 읽고, 그 뒤는 숫자를 그대로 넘겨 음성 엔진이 읽게 합니다.
export function countWord(count) {
  return numberWords[count] ?? String(count);
}

export function loadVoiceMode(storage) {
  try {
    const mode = storage.getItem(storageKey);
    return voiceModes.includes(mode) ? mode : defaultMode;
  } catch {
    return defaultMode;
  }
}

export function saveVoiceMode(storage, mode) {
  if (!voiceModes.includes(mode)) throw new RangeError('알 수 없는 음성 안내 방식입니다.');
  storage.setItem(storageKey, mode);
}

// 반복을 마친 직후 덧붙일 짧은 안내입니다. 한 반복에는 하나만 말하고, 깊이 안내를 상체 안내보다 먼저 고릅니다.
function repetitionAdvice(state) {
  if (state.countOnly) return '';
  if (state.count === 1) return '이 깊이를 기준으로 할게요';
  if (state.warning && state.warningReason === '첫 반복보다 얕음') return '조금 더 앉아 주세요';
  if (state.warning && state.warningReason === '첫 반복보다 깊음') return '첫 반복 깊이에 맞춰 보세요';
  if (state.leanIncreased) return '상체 각도를 유지해 보세요';
  return '';
}

// 세트 하나 동안 이전 코칭 상태를 기억하고, 새 상태에서 읽을 문장 하나를 돌려줍니다. 읽을 것이 없으면 null입니다.
// getMode는 세트 중에 모드를 바꿔도 바로 반영되도록 함수로 받습니다. time은 프레임 시각(초)입니다.
export function createVoiceCues({ getMode, targetReps }) {
  let previous;
  let started = false;
  const lastSpoken = new Map();

  function once(text, time) {
    const last = lastSpoken.get(text);
    if (last !== undefined && time - last < repeatSeconds) return null;
    lastSpoken.set(text, time);
    return text;
  }

  function next(state, time) {
    const before = previous ?? { phase: 'positioning', count: 0, held: 0, highlightDepth: false, reacquiring: false };
    previous = state;
    const mode = getMode();
    if (mode === 'off') return null;

    // 버틴 시간을 재는 운동(플랭크)은 count가 초입니다. 10초마다와 목표를 채운 순간만 읽습니다.
    if (state.hold && state.count > before.count) {
      if (state.count === targetReps) return `목표 ${targetReps}초를 채웠어요`;
      return state.count % holdAnnounceSeconds === 0 ? `${state.count}초` : null;
    }
    if (state.count > before.count) {
      const parts = [countWord(state.count)];
      if (state.count === targetReps) parts.push(`목표 ${targetReps}회를 채웠어요`);
      else if (mode === 'full') parts.push(repetitionAdvice(state));
      return parts.filter(Boolean).join('. ');
    }
    if (mode !== 'full') return null;

    // 처음 준비가 끝났을 때만 복압 알림을 붙입니다. 관절을 다시 찾은 경우에는 이어서 하라고만 말합니다.
    if (state.phase === 'active' && !state.reacquiring && (before.phase === 'positioning' || before.reacquiring)) {
      const text = started ? '다시 확인했어요. 이어서 하세요'
        : state.hold ? '준비됐어요. 배에 힘을 주고 그대로 버티세요' : '준비됐어요. 숨을 들이쉬고 복압을 잡은 뒤 시작하세요';
      started = true;
      return once(text, time);
    }
    if (state.held > before.held) {
      const guide = holdReasonGuide(state.holdReason);
      const text = guide ? guide.voice : '몸 전체가 화면에 보이게 해 주세요';
      return text && once(text, time);
    }
    if (state.highlightDepth && !before.highlightDepth) return once('이제 일어서세요', time);
    return null;
  }

  return { next };
}

// 휴식 타이머의 남은 시간(초)에 맞춰 읽을 문장입니다. 끄기 모드가 아니면 횟수 모드에서도 읽습니다.
export function restCue(mode, secondsLeft) {
  if (mode === 'off') return null;
  if (secondsLeft === 10) return '휴식 10초 남았어요';
  if (secondsLeft === 0) return '휴식이 끝났어요. 다음 세트를 준비하세요';
  return null;
}

// 계획한 세트를 모두 마쳤을 때 읽을 문장입니다. 끄기 모드에서는 읽지 않습니다.
export function finishCue(mode) {
  return mode === 'off' ? null : '오늘 운동을 마쳤어요';
}
