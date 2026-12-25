import { exercises } from './exercises.js';
import { createHoldCoach } from './hold-coach.js';
import { holdReason, holdReasonGuide } from './hold-reasons.js';
import { withObjectParticle } from './korean.js';
import { createRepetitionTracker } from './squat.js';
import { repetitionEvent } from './workout-records.js';

const readySeconds = .5;
const defaultHoldSeconds = .35;
// 첫 반복과 깊이가 이 비율 안에서 다르면 같은 깊이로 봅니다.
export const depthTolerance = .20;
const cueSeconds = .25;
// 첫 반복보다 상체가 이만큼(도) 더 숙여지면 안내합니다. 카메라 각도 오차(약 5도)보다 충분히 큰 변화만 봅니다.
const leanIncrease = 10;

// 한 세트의 준비, 측정, 보류와 복귀를 관리합니다. 첫 완료 반복을 그 세트의 깊이 기준으로 사용합니다.
// exercise는 exercises.js의 운동 규칙입니다. countOnly인 운동은 첫 반복과 비교하거나 자세를 안내하지 않고 횟수만 셉니다.
// 버틴 시간을 재는 운동(exercise.hold)은 hold-coach.js가 같은 상태 형식으로 판정합니다.
export function createLiveCoach(exercise = exercises.squat) {
  if (exercise.hold) return createHoldCoach(exercise);
  const tracker = createRepetitionTracker(exercise);
  // 준비할 때 이 범위(기준 자세 길이 대비) 안에서 움직이면 가만히 서 있는 것으로 봅니다.
  const stillRange = exercise.stillRange ?? .035;
  // 관절이 이 시간(초) 안에 다시 보이면 하던 반복을 이어 갑니다.
  const holdSeconds = exercise.holdSeconds ?? defaultHoldSeconds;
  const isStanding = exercise.isStanding ?? (frame => frame.angle >= 145);
  // 시작 자세로 이만큼(초) 멈춰야 세기 시작합니다. 쉬지 않고 이어 하는 운동은 규칙에서 더 짧게 정합니다.
  const readyHold = exercise.readySeconds ?? readySeconds;
  let readySince;
  let readyPosition;
  let missingSince;
  let holdAnnounced = false;
  // 마지막으로 알린 보류의 이유 코드입니다. 음성 문장을 고를 때 씁니다.
  let heldFor;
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
  // 다른 운동으로 보여 세지 않는 동작의 구간입니다.
  let activeMistake;
  // 진행 중인 반복에서 관절이 오래 가려졌는지입니다. 그 사이의 최저점과 각도는 알 수 없습니다.
  let hiddenDuringRepetition = false;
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
    return { phase, count, shallower, held, holdReason: heldFor, cue, warning, warningReason: warning ? warningReason : undefined,
      highlightDepth, targetDepth, matched, frameHeld, reacquiring: needsStanding, leanIncreased,
      countOnly: Boolean(exercise.countOnly),
      // 깊이 막대에 쓰는 지금 깊이입니다. 서 있거나 반복을 시작하지 않았으면 0입니다.
      currentDepth: tracker.currentDepth() ?? 0 };
  }

  // 다른 운동으로 보이는 동안 세지 않는 이유를 알립니다. 한 동작에 한 번만 기록하고, 안내는 다음 반복까지 남겨 둡니다.
  // 다른 운동이 아니면 false입니다.
  function announceMistake(time) {
    const reason = tracker.mistaken();
    if (!reason) {
      activeMistake = undefined;
      return false;
    }
    if (!activeMistake) {
      held += 1;
      heldFor = reason;
      activeMistake = event('판단 보류', time, time, reason);
      const guide = holdReasonGuide(reason);
      cue = `${guide.title}. ${guide.description}`;
      warning = true;
      warningReason = guide.label;
      matched = false;
    }
    activeMistake.end = time - firstTime;
    beyondSince = undefined;
    activeWarning = undefined;
    return true;
  }

  // 몸이 있을 수 없는 거리로 튄 프레임은 잘못 인식한 것이므로 관절이 안 보인 프레임과 똑같이 다룹니다.
  // 실제로 자리를 옮겼다면 보류 시간이 지난 뒤 새 위치에서 준비 자세를 다시 확인합니다.
  function withoutJump(frame) {
    const baseline = tracker.baseline();
    if (!frame.position || !baseline || !exercise.jumped?.(frame.position, baseline)) return frame;
    return { ...frame, position: null, angle: null, reason: exercise.hiddenReason ?? holdReason.jointsHidden };
  }

  // 프레임 단절이나 관절 누락을 처리하고 반복 판정 및 현재 코칭 상태를 갱신합니다.
  // counting이 false이면 자세만 따라가고 그동안 마친 반복은 세지 않습니다. 시작 전 카운트다운에 씁니다.
  function push(received, { counting = true } = {}) {
    const frame = withoutJump(received);
    highlightDepth = false;
    frameHeld = false;
    firstTime ??= frame.time;
    if (previousTime !== undefined && frame.time - previousTime > .375) {
      tracker.push({ time: frame.time, angle: null, reason: holdReason.frameGap });
      readySince = undefined;
      beyondSince = undefined;
      needsStanding = true;
    }
    previousTime = frame.time;
    if (!frame.position || frame.angle === null || frame.reason) {
      frameHeld = true;
      missingSince ??= frame.time;
      // 관절이 한두 프레임 튀는 일은 흔하므로 짧은 끊김은 무시하고 하던 반복을 이어 갑니다.
      // 여기서 준비 자세를 다시 요구하면 쉬지 않고 이어서 하는 반복을 모두 놓칩니다.
      if (frame.time - missingSince < holdSeconds) return read();
      warning = false;
      matched = false;
      activeWarning = undefined;
      tracker.push(frame);
      beyondSince = undefined;
      needsStanding = true;
      readySince = undefined;
      if (!holdAnnounced) {
        held += 1;
        heldFor = frame.reason ?? holdReason.jointsHidden;
        activeHold = event('판단 보류', missingSince, frame.time, heldFor);
      } else if (activeHold) {
        activeHold.end = frame.time - firstTime;
      }
      holdAnnounced = true;
      cue = `${(holdReasonGuide(frame.reason) ?? holdReasonGuide(holdReason.jointsHidden)).title}.`;
      phase = phase === 'positioning' ? phase : 'holding';
      return read();
    }
    if (missingSince !== undefined && frame.time - missingSince >= defaultHoldSeconds) hiddenDuringRepetition = true;
    activeHold = undefined;
    missingSince = undefined;
    holdAnnounced = false;
    if (phase === 'positioning' || needsStanding) {
      warning = false;
      if (!isStanding(frame)) {
        readySince = undefined;
        cue = exercise.readyCue ?? '시작 기준을 잡을 수 있도록 잠시 똑바로 서주세요.';
        return read();
      }
      // 세트의 첫 준비는 다리까지 실제로 보이는 프레임으로만 끝냅니다. 잠깐 가려진 프레임은 준비 시간을 되돌리지 않고 건너뜁니다.
      // 이미 시작한 세트를 이어 갈 때는 서서 멈췄는지만 확인합니다. 기준 자세는 집계기가 다리가 보이는 프레임에서 다시 잡습니다.
      if (frame.position.legEstimated && phase === 'positioning') return read();
      if (readySince === undefined || Math.abs(frame.position.hipY - readyPosition) > frame.position.span * stillRange) {
        readySince = frame.time;
        readyPosition = frame.position.hipY;
      }
      cue = exercise.readyCue ?? '전신이 보이는 상태에서 잠시 서주세요.';
      if (frame.time - readySince < readyHold) return read();
      const resumed = phase !== 'positioning';
      phase = 'active';
      needsStanding = false;
      const name = withObjectParticle(exercise.name);
      cue = resumed ? `관절을 다시 확인했어요. ${name} 이어서 하세요.` : `준비됐어요. ${name} 시작하세요.`;
    }
    const repetition = tracker.push(frame);
    const partlyHidden = hiddenDuringRepetition;
    if (repetition || tracker.currentDepth() === undefined) hiddenDuringRepetition = false;
    if (!counting || announceMistake(frame.time)) return read();
    if (repetition && exercise.countOnly) {
      warning = false;
      count += 1;
      cue = `${count}회째 셌어요.`;
      // 깊이를 비교하지 않는 운동이므로 깊이는 저장하지 않습니다. 저장하면 화면이 스쿼트 깊이처럼 해석합니다.
      // 최저점이 가려졌으면 그 시각과 각도도 추측하지 않고 뺍니다.
      const measured = partlyHidden ? { bottom: undefined, minimum: undefined } : {};
      events.push(repetitionEvent({ ...repetition, ...measured, depth: undefined }, firstTime));
    } else if (repetition) {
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
    } else if (targetDepth !== undefined && tracker.squatted() && tracker.currentDepth() > targetDepth * (1 + depthTolerance)) {
      beyondSince ??= frame.time;
      if (frame.time - beyondSince >= cueSeconds) {
        warning = true;
        warningReason = '첫 반복보다 깊음';
        highlightDepth = true;
        matched = false;
        activeWarning ??= event('깊이 경고', beyondSince, frame.time, warningReason);
        activeWarning.end = frame.time - firstTime;
        // 일어서는 동작이 아닌 운동(카프 레이즈, 힙 브리지, 푸시업)은 규칙에 맞는 문구를 씁니다.
        cue = exercise.deeperCue ?? '첫 반복보다 깊어졌어요. 같은 깊이가 목표라면 이제 일어서 보세요.';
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
