// 반복 대신 자세를 버틴 시간을 재는 운동(플랭크)의 실시간 판정입니다.
// live-coach.js와 같은 상태 형식을 돌려줘서 앱의 세트 진행, 음성 안내, 저장 코드를 그대로 씁니다. count에는 버틴 초(내림)가 들어갑니다.
// exercise.fault(position)는 곧은 자세이면 null, 아니면 이유 코드(hold-reasons.js)를 돌려줍니다. 시각 단위는 초입니다.
import { holdReason, holdReasonGuide } from './hold-reasons.js';
import { withObjectParticle } from './korean.js';

// 곧은 자세로 이만큼(초) 멈춰야 재기 시작합니다. 반복 운동의 준비 시간과 같습니다.
const readySeconds = .5;
// 관절이 이 시간(초) 안에 다시 보이면 그대로 이어서 잽니다. 반복 운동의 보류 기준과 같습니다.
const hiddenSeconds = .35;
// 자세가 이 시간(초) 넘게 무너져야 시간을 멈춥니다. 관절이 한두 프레임 튀어 각도가 잠깐 벗어나는 일이 흔합니다.
const breakSeconds = .5;
// 프레임 사이가 이보다(초) 길면 그 사이는 보지 못한 것이므로 시간에 넣지 않습니다. live-coach.js의 프레임 단절 기준과 같습니다.
const frameGapSeconds = .375;

export function createHoldCoach(exercise) {
  const readyHold = exercise.readySeconds ?? readySeconds;
  const hiddenHold = exercise.holdSeconds ?? hiddenSeconds;
  let phase = 'positioning';
  let elapsed = 0;
  let firstTime;
  let previousTime;
  let readySince;
  let missingSince;
  let brokenSince;
  let activeHold;
  let held = 0;
  let heldFor;
  let cue;
  let warning = false;
  let warningReason;
  let frameHeld = false;
  let resumed = false;
  const events = [];

  function event(start, end, reason) {
    const entry = { kind: '판단 보류', start: Math.max(0, start - firstTime), end: Math.max(0, end - firstTime), message: reason };
    events.push(entry);
    return entry;
  }

  // 판단을 멈춘 구간을 한 번만 기록하고, 이어지는 동안 끝 시각만 늘립니다.
  // 관절을 놓친 구간은 이유(사람 없음, 관절 가려짐)가 프레임마다 바뀌어도 한 구간으로 봅니다. 자세가 무너진 구간은 이유가 바뀌면 나눕니다.
  function hold(start, time, reason, counting, hidden) {
    if (activeHold && activeHold.hidden === hidden && (hidden || activeHold.entry.message === reason)) {
      activeHold.entry.end = time - firstTime;
      return;
    }
    if (!counting) return;
    held += 1;
    heldFor = reason;
    activeHold = { entry: event(start, time, reason), hidden };
  }

  function read() {
    return {
      phase, count: Math.floor(elapsed), seconds: elapsed, held, holdReason: heldFor, cue,
      warning, warningReason: warning ? warningReason : undefined,
      highlightDepth: false, matched: false, frameHeld, reacquiring: resumed, leanIncreased: false, shallower: 0,
      countOnly: true, hold: true,
      // 자세가 무너진 채 이어진 시간(초)입니다. 세트를 끝내도 되는지 앱이 판단할 때 씁니다.
      brokenFor: brokenSince === undefined || previousTime === undefined ? 0 : previousTime - brokenSince,
      currentDepth: 0,
    };
  }

  // 준비 상태에서 끝난 세트는 집계 불가(null)입니다.
  function report() {
    return { count: phase === 'positioning' ? null : Math.floor(elapsed), events: events.map(entry => ({ ...entry })) };
  }

  // counting이 false이면 자세만 확인하고 시간은 재지 않습니다. 시작 전 카운트다운에 씁니다.
  function push(frame, { counting = true } = {}) {
    firstTime ??= frame.time;
    const step = previousTime === undefined ? 0 : frame.time - previousTime;
    previousTime = frame.time;
    // 이번 프레임까지의 시간을 더할지 정합니다. 끊긴 구간은 넣지 않습니다.
    const add = () => {
      if (counting && phase === 'active' && step <= frameGapSeconds) elapsed += step;
    };
    frameHeld = false;
    const position = frame.position && frame.angle !== null && !frame.reason ? frame.position : null;

    if (!position) {
      frameHeld = true;
      missingSince ??= frame.time;
      if (frame.time - missingSince < hiddenHold) {
        add();
        return read();
      }
      readySince = undefined;
      brokenSince = undefined;
      warning = false;
      const reason = frame.reason ?? holdReason.jointsHidden;
      hold(missingSince, frame.time, reason, counting && phase !== 'positioning', true);
      cue = `${(holdReasonGuide(reason) ?? holdReasonGuide(holdReason.jointsHidden)).title}.`;
      if (phase === 'active') phase = 'holding';
      return read();
    }
    missingSince = undefined;
    const fault = exercise.fault(position);

    // 처음 시작하거나 관절을 놓친 뒤에는 곧은 자세로 잠시 멈춰야 다시 잽니다.
    if (phase !== 'active') {
      if (activeHold && !fault) activeHold = undefined;
      if (fault) {
        readySince = undefined;
        cue = exercise.readyCue;
        return read();
      }
      readySince ??= frame.time;
      cue = exercise.readyCue;
      if (frame.time - readySince < readyHold) return read();
      resumed = phase === 'holding';
      phase = 'active';
      activeHold = undefined;
      cue = resumed ? '다시 확인했어요. 이어서 버티세요.' : `준비됐어요. ${withObjectParticle(exercise.name)} 시작하세요.`;
      return read();
    }

    if (!fault) {
      if (warning) cue = '좋아요. 그대로 버티세요.';
      warning = false;
      brokenSince = undefined;
      activeHold = undefined;
      add();
      return read();
    }
    brokenSince ??= frame.time;
    if (frame.time - brokenSince < breakSeconds) {
      add();
      return read();
    }
    const guide = holdReasonGuide(fault);
    if (activeHold?.entry.message !== fault && guide) cue = `${guide.title}. ${guide.description}`;
    warning = true;
    warningReason = guide?.label;
    hold(brokenSince, frame.time, fault, counting, false);
    return read();
  }

  return { push, read, report };
}
