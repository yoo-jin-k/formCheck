import { exercises } from './exercises.js';
import { createRepetitionTracker } from './squat.js';
import { repetitionEvent } from './workout-records.js';

const readySeconds = .5;
const holdSeconds = .35;
// 첫 반복과 깊이가 이 비율 안에서 다르면 같은 깊이로 봅니다.
export const depthTolerance = .20;
const cueSeconds = .25;
// 첫 반복보다 상체가 이만큼(도) 더 숙여지면 안내합니다. 카메라 각도 오차(약 5도)보다 충분히 큰 변화만 봅니다.
const leanIncrease = 10;

const holdMessages = {
  '사람 미검출': '카메라 앞으로 돌아와 전신이 보이게 해주세요.',
  '몸통 방향 추정 불안정': '머리 위와 발 아래에 여백이 생기도록 한 걸음 물러나 주세요.',
  '여러 사람 감지': '운동하는 사람 한 명만 화면에 들어오게 해주세요.',
  '필수 관절 가림·잘림 또는 낮은 신뢰도': '몸이 잘리지 않도록 한 걸음 물러나고, 측면에서 다리가 보이게 해주세요.',
};

// 한 세트의 준비, 측정, 보류와 복귀를 관리합니다. 첫 완료 반복을 그 세트의 깊이 기준으로 사용합니다.
export function createLiveCoach() {
  const tracker = createRepetitionTracker(exercises.squat);
  let readySince;
  let readyPosition;
  let missingSince;
  let holdAnnounced = false;
  let needsStanding = false;
  let previousTime;
  let targetDepth;
  let baselineLean;
  let leanIncreased = false;
  let shallower = 0;
  let count = 0;
  let held = 0;
  let cue;
  let warning = false;
  let warningReason;
  let highlightDepth = false;
  let beyondSince;
  let phase = 'positioning';
  let matched = false;
  let frameHeld = false;
  let firstTime;
  let activeHold;
  let activeWarning;
  const events = [];

  // 세트에서 처음 받은 프레임을 0초로 삼아 경고와 보류 시각을 저장합니다.
  function event(kind, start, end, message) {
    const entry = { kind, start: Math.max(0, start - firstTime), end: Math.max(0, end - firstTime), message };
    events.push(entry);
    return entry;
  }

  // 저장용 요약을 반환합니다. 준비 상태에서 종료된 세트는 집계 불가로 표시합니다.
  function report() {
    return { count: phase === 'positioning' ? null : count, events: events.map(entry => ({ ...entry })) };
  }

  function read() {
    return { phase, count, shallower, held, cue, warning, warningReason: warning ? warningReason : undefined,
      highlightDepth, targetDepth, matched, frameHeld, reacquiring: needsStanding, leanIncreased,
      // 깊이 막대에 쓰는 지금 깊이입니다. 서 있거나 반복을 시작하지 않았으면 0입니다.
      currentDepth: tracker.currentDepth() ?? 0 };
  }

  // 프레임 단절이나 관절 누락을 처리하고 반복 판정 및 현재 코칭 상태를 갱신합니다.
  // counting이 false이면 자세만 따라가고 그동안 마친 반복은 세지 않습니다. 시작 전 카운트다운에 씁니다.
  function push(frame, { counting = true } = {}) {
    highlightDepth = false;
    frameHeld = false;
    firstTime ??= frame.time;
    if (previousTime !== undefined && frame.time - previousTime > .375) {
      tracker.push({ time: frame.time, angle: null, reason: '영상 프레임 끊김' });
      readySince = undefined;
      beyondSince = undefined;
      needsStanding = true;
    }
    previousTime = frame.time;
    if (!frame.position || frame.angle === null || frame.reason) {
      warning = false;
      matched = false;
      frameHeld = true;
      activeWarning = undefined;
      tracker.push(frame);
      beyondSince = undefined;
      missingSince ??= frame.time;
      needsStanding = true;
      readySince = undefined;
      if (frame.time - missingSince >= holdSeconds) {
        if (!holdAnnounced) {
          held += 1;
          activeHold = event('판단 보류', missingSince, frame.time, frame.reason ?? '관절 확인 필요');
        } else if (activeHold) {
          activeHold.end = frame.time - firstTime;
        }
        holdAnnounced = true;
        cue = holdMessages[frame.reason] ?? '머리와 발끝이 모두 보이도록 카메라 위치를 확인해주세요.';
        phase = phase === 'positioning' ? phase : 'holding';
      }
      return read();
    }
    activeHold = undefined;
    missingSince = undefined;
    holdAnnounced = false;
    if (phase === 'positioning' || needsStanding) {
      warning = false;
      const standing = frame.angle >= 145;
      if (!standing) {
        readySince = undefined;
        cue = '시작 기준을 잡을 수 있도록 잠시 똑바로 서주세요.';
        return read();
      }
      if (readySince === undefined || Math.abs(frame.position.hipY - readyPosition) > frame.position.span * .035) {
        readySince = frame.time;
        readyPosition = frame.position.hipY;
      }
      cue = '전신이 보이는 상태에서 잠시 서주세요.';
      if (frame.time - readySince < readySeconds) return read();
      const resumed = phase !== 'positioning';
      phase = 'active';
      needsStanding = false;
      cue = resumed ? '관절을 다시 확인했어요. 스쿼트를 이어서 하세요.' : '준비됐어요. 스쿼트를 시작하세요.';
    }
    const repetition = tracker.push(frame);
    if (!counting) return read();
    if (repetition) {
      // 상체 기울기는 측정된 첫 반복을 기준으로 삼고, 깊이 경고보다 낮은 우선순위로 안내합니다.
      baselineLean ??= repetition.torsoLean;
      leanIncreased = Number.isFinite(repetition.torsoLean) && Number.isFinite(baselineLean) &&
        repetition.torsoLean - baselineLean >= leanIncrease;
      warning = false;
      matched = false;
      beyondSince = undefined;
      count += 1;
      if (targetDepth === undefined) {
        targetDepth = repetition.depth;
        cue = '첫 반복을 기준 깊이로 잡았어요.';
      } else if (repetition.depth < targetDepth * (1 - depthTolerance)) {
        shallower += 1;
        warning = true;
        warningReason = '첫 반복보다 얕음';
        event('깊이 경고', repetition.start, repetition.end, warningReason);
        // 경고 문구가 '집계 실패'로 읽히지 않도록, 이번 반복을 셌다는 사실을 먼저 말합니다.
        cue = `${count}회째 셌어요. 첫 반복보다 조금 얕아요.`;
      } else if (repetition.depth > targetDepth * (1 + depthTolerance)) {
        warning = true;
        warningReason = '첫 반복보다 깊음';
        if (activeWarning) activeWarning.end = repetition.end - firstTime;
        else event('깊이 경고', repetition.start, repetition.end, warningReason);
        cue = `${count}회째 셌어요. 첫 반복보다 조금 깊어요.`;
      } else if (leanIncreased) {
        matched = true;
        cue = '첫 반복보다 상체가 더 숙여졌어요. 상체 각도를 유지해 보세요.';
      } else {
        matched = true;
        cue = '첫 반복과 비슷한 깊이예요.';
      }
      // 완료 반복은 영상 분석과 같은 저장 형식으로 최저점, 각도, 깊이, 상체 기울기를 함께 남깁니다.
      events.push(repetitionEvent(repetition, firstTime));
      activeWarning = undefined;
    } else if (targetDepth !== undefined && tracker.currentDepth() > targetDepth * (1 + depthTolerance)) {
      beyondSince ??= frame.time;
      if (frame.time - beyondSince >= cueSeconds) {
        warning = true;
        warningReason = '첫 반복보다 깊음';
        highlightDepth = true;
        matched = false;
        activeWarning ??= event('깊이 경고', beyondSince, frame.time, warningReason);
        activeWarning.end = frame.time - firstTime;
        cue = '첫 반복보다 깊어졌어요. 같은 깊이가 목표라면 이제 일어서 보세요.';
      }
    } else {
      if (beyondSince !== undefined && warning) {
        warning = false;
        matched = true;
        cue = '기준 깊이 범위로 돌아왔어요.';
      }
      beyondSince = undefined;
    }
    return read();
  }

  return { push, read, report };
}
