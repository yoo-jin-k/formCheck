// 운동 한 번의 진행을 관리합니다: 전신 맞추기 → 카운트다운 → 운동 → 휴식 → 다음 세트 → 완료.
// 화면, 카메라, 음성에 접근하지 않아 기기 없이 테스트할 수 있습니다. 반복 판정은 공용 코드(live-coach.js)에 맡깁니다.
// now는 초 단위 현재 시각입니다. 프레임 시각과 기준이 다르므로 카운트다운과 휴식에는 now만 씁니다.
import type { Coach, CoachState, Equipment, SessionPhase, SetEvent, SetResult, WorkoutPlan } from './types';

const countdownSeconds = 3;
// 목표를 채운 뒤에도 잠시 더 셉니다. 마지막 반복의 복귀가 늦게 잡히거나 사용자가 더 할 수 있기 때문입니다.
const goalGraceSeconds = 2;
// 그때 앉아 있는 중이면 그 반복을 마칠 때까지 기다립니다. 몸을 숙인 채 자리를 정리하는 경우를 위해 이 시간까지만 기다립니다.
const goalExtraSeconds = 10;
// 보류가 길어지면 촬영 위치를 다시 안내하고, 더 길어지면 자리를 비운 것으로 보고 멈춥니다.
const longHoldSeconds = 10;
// 벤치프레스에서 바를 거치대로 옮기면 손 높이가 조금 달라집니다. 이보다 더 내렸을 때만 반복하는 중으로 봅니다.
const pressingDepth = .2;
const autoPauseSeconds = 60;
// 버티는 운동(플랭크)에서 자세가 이만큼(초) 무너진 채 이어지면 쉬려고 내려온 것으로 보고 세트를 끝냅니다.
// 잠깐 엉덩이가 처졌다가 바로잡는 경우는 보통 몇 초 안이라 그보다 넉넉히 잡았습니다(추정).
const holdBreakEndSeconds = 5;

export type SessionSnapshot = {
  phase: SessionPhase;
  setNumber: number;
  coach: CoachState | null;
  lastRepetition: SetEvent | null;
  countdownLeft: number;
  restLeft: number;
  restTotal: number;
  longHold: boolean;
  results: SetResult[];
  // 마지막 세트를 인식하지 못해 반복 수를 직접 입력받아야 하는 상태입니다.
  needsManualCount: boolean;
  // 지금 그만두어도 남길 반복이 있는지입니다.
  hasProgress: boolean;
  // 세트 번호별로 판정이 시작된 카메라 시각(초)입니다. 반복 시각은 이 시각부터 셉니다. 녹화 영상에서 반복 위치를 찾는 데 씁니다.
  origins: Record<number, number>;
};

type Options = { plan: WorkoutPlan; equipment: Equipment; createCoach: () => Coach };

export function createWorkoutSession({ plan, equipment, createCoach }: Options) {
  let phase: SessionPhase = 'loading';
  let coach = createCoach();
  let coachState: CoachState | null = null;
  let lastRepetition: SetEvent | null = null;
  let countdownEnds = 0;
  let restEnds = 0;
  let restTotal = 0;
  let countdownLeft = 0;
  let restLeft = 0;
  let goalReachedAt: number | null = null;
  let holdingSince: number | null = null;
  let longHold = false;
  let needsManualCount = false;
  const results: SetResult[] = [];
  // 지금 세트의 판정기에 처음 넣은 프레임 시각입니다(live-coach.js의 firstTime과 같은 값).
  let origin: number | null = null;
  const origins: Record<number, number> = {};

  const isMeasuring = () => phase === 'active' || phase === 'holding';

  function clearTimers() {
    goalReachedAt = null;
    holdingSince = null;
    longHold = false;
  }

  function resetCoach() {
    coach = createCoach();
    origin = null;
    coachState = null;
    lastRepetition = null;
  }

  function beginSet() {
    resetCoach();
    clearTimers();
    phase = 'positioning';
  }

  function startCounting(now: number) {
    phase = 'active';
    // 목표를 채운 뒤 일시정지했다가 이어서 하면, 더 하지 않을 때 다시 자동으로 끝나게 합니다.
    if ((coachState?.count ?? 0) >= plan.targetReps) goalReachedAt = now;
  }

  function cameraReady() {
    if (phase === 'loading') phase = 'positioning';
  }

  function pushFrame(frame: unknown, now: number) {
    if (phase !== 'positioning' && phase !== 'countdown' && !isMeasuring()) return;
    const previousCount = coachState?.count ?? 0;
    const time = (frame as { time?: unknown }).time;
    if (origin === null && typeof time === 'number' && Number.isFinite(time)) origin = time;
    // 시작 전에 움직인 반복은 세지 않습니다.
    coachState = coach.push(frame, { counting: phase !== 'countdown' });
    const standing = coachState.phase === 'active' && !coachState.reacquiring;

    if (phase === 'positioning') {
      if (!standing) return;
      // 벤치프레스는 바를 든 채 기다리면 힘이 빠지고 위험하므로 카운트다운 없이 바로 셉니다.
      if (plan.exercise === 'bench') return startCounting(now);
      phase = 'countdown';
      countdownEnds = now + countdownSeconds;
      countdownLeft = countdownSeconds;
      return;
    }
    if (phase === 'countdown') return;

    if (coachState.count > previousCount) {
      lastRepetition = coach.report().events.filter(event => event.kind === '완료 반복').at(-1) ?? null;
      if (coachState.count >= plan.targetReps) goalReachedAt = now;
    }
    if (coachState.phase === 'holding') {
      phase = 'holding';
      holdingSince ??= now;
    } else {
      phase = 'active';
      holdingSince = null;
      longHold = false;
    }
  }

  // 시간이 지나야 바뀌는 상태를 처리합니다. 프레임이 끊겨도 카운트다운과 휴식이 이어지도록 따로 부릅니다.
  function tick(now: number) {
    if (phase === 'countdown') {
      countdownLeft = Math.max(0, Math.ceil(countdownEnds - now));
      if (countdownLeft > 0) return;
      startCounting(now);
    } else if (phase === 'resting') {
      restLeft = Math.max(0, Math.ceil(restEnds - now));
      // 반복 수 입력을 기다리는 동안에는 다음 세트로 넘어가지 않습니다.
      if (restLeft === 0 && !needsManualCount) beginSet();
    } else if (isMeasuring()) {
      if (goalReachedAt !== null) {
        const waited = now - goalReachedAt;
        const moving = (coachState?.currentDepth ?? 0) > (plan.exercise === 'bench' ? pressingDepth : 0);
        // 데드리프트는 목표를 채우면 바벨을 내려놓고 일어서므로, 기다리면 그 동작까지 1회로 셉니다.
        if (waited >= goalGraceSeconds && (plan.exercise === 'deadlift' || !moving || waited >= goalExtraSeconds)) return endSet(now);
      }
      if (coachState?.hold && coachState.count > 0 && (coachState.brokenFor ?? 0) >= holdBreakEndSeconds) return endSet(now);
      if (holdingSince !== null) {
        longHold = now - holdingSince >= longHoldSeconds;
        if (now - holdingSince >= autoPauseSeconds) pause();
      }
    }
  }

  function pause() {
    if (phase !== 'positioning' && phase !== 'countdown' && !isMeasuring()) return;
    clearTimers();
    phase = 'paused';
  }

  // 일시정지 동안 자세가 바뀌므로 서 있는 자세를 다시 확인한 뒤 이어서 셉니다.
  function resume() {
    if (phase === 'paused') phase = 'positioning';
  }

  function restartSet() {
    if (phase === 'paused') beginSet();
  }

  // 지금 세트를 결과에 넣습니다. 반복을 측정하지 못한 세트이면 true를 돌려줍니다.
  function recordSet(): boolean {
    clearTimers();
    const report = coach.report();
    // 몸을 놓친 채 한 번도 세지 못했다면 0회가 아니라 측정하지 못한 세트입니다.
    const unmeasured = report.count === null || (report.count === 0 && Boolean(coachState?.held));
    const result: SetResult = { ...report, count: unmeasured ? null : report.count, equipment };
    if (plan.loadKg !== null) result.loadKg = plan.loadKg;
    results.push(result);
    if (origin !== null) origins[results.length] = origin;
    return unmeasured;
  }

  function endSet(now: number) {
    if (phase !== 'paused' && !isMeasuring()) return;
    needsManualCount = recordSet();
    if (results.length >= plan.targetSets) {
      phase = 'finished';
      return;
    }
    if (plan.restSeconds === 0 && !needsManualCount) {
      beginSet();
      return;
    }
    phase = 'resting';
    restTotal = plan.restSeconds;
    restEnds = now + restTotal;
    restLeft = restTotal;
  }

  // 휴식과 완료 화면에서는 이미 결과에 넣은 세트이므로 진행 중인 반복으로 보지 않습니다.
  const countInProgress = () => (phase === 'resting' || phase === 'finished' ? 0 : coachState?.count ?? 0);

  // 계획한 세트를 다 채우지 않고 끝냅니다. 하던 세트도 센 반복이 있으면 함께 남깁니다.
  function finish() {
    if (countInProgress() > 0) recordSet();
    if (!results.length) return;
    needsManualCount = false;
    phase = 'finished';
  }

  // 인식하지 못한 세트의 반복 수입니다. null이면 측정 못 함으로 그대로 둡니다.
  function submitManualCount(count: number | null) {
    const result = results.at(-1);
    if (!needsManualCount || !result) return;
    if (count !== null) {
      result.count = count;
      result.manual = true;
    }
    needsManualCount = false;
  }

  function adjustRest(seconds: number, now: number) {
    if (phase !== 'resting') return;
    restEnds = Math.max(now, restEnds + seconds);
    // 늘린 시간이 원의 한 바퀴를 넘지 않도록 전체 시간도 함께 늘립니다.
    restLeft = Math.ceil(restEnds - now);
    restTotal = Math.max(restTotal, restLeft);
  }

  function skipRest() {
    if (phase === 'resting' && !needsManualCount) beginSet();
  }

  function snapshot(): SessionSnapshot {
    return {
      phase, coach: coachState, lastRepetition, countdownLeft, restLeft, restTotal, longHold, needsManualCount,
      hasProgress: results.length > 0 || countInProgress() > 0,
      origins: { ...origins },
      // 휴식과 완료 화면에서는 방금 마친 세트 번호를 씁니다.
      setNumber: phase === 'resting' || phase === 'finished' ? results.length : results.length + 1,
      results: results.map(result => ({ ...result })),
    };
  }

  return {
    cameraReady, pushFrame, tick, pause, resume, restartSet, endSet, finish, submitManualCount, adjustRest, skipRest, snapshot,
  };
}

export type WorkoutSession = ReturnType<typeof createWorkoutSession>;
