// 운동 한 번을 이루는 값의 형식입니다. 화면, 저장, 판정이 모두 이 형식을 함께 씁니다.

// 서버가 받는 기구 이름 중 앱에서 쓰는 것입니다.
export type Equipment = '맨몸' | '바벨' | '덤벨';

// 실시간으로 셀 수 있는 운동입니다. 공용 판정 코드(exercises.js)와 서버의 종목 코드가 같습니다.
export type ExerciseKey = 'squat' | 'deadlift' | 'bench' | 'press' | 'pushup' | 'lunge' | 'bridge' | 'calf' | 'plank' | 'jumpingjack' | 'situp' | 'sideplank';

export type WorkoutPlan = {
  exercise: ExerciseKey;
  // 무게를 입력하지 않으면 null이고, 0은 맨몸을 뜻합니다.
  loadKg: number | null;
  // 버틴 시간을 재는 운동(플랭크)은 목표 시간(초)입니다. 서버와 저장 형식의 목표 반복 칸을 그대로 씁니다.
  targetReps: number;
  targetSets: number;
  restSeconds: number;
};

// 공용 판정 코드(workout-records.js)가 만드는 관찰입니다. 시각은 세트 시작을 0초로 한 값입니다.
export type SetEvent = {
  kind: string;
  start: number;
  end: number;
  peak?: number;
  angle?: number;
  depth?: number;
  torsoLean?: number;
  assessment?: string;
  message?: string;
};

export type SetResult = {
  // 인식하지 못한 세트는 0이 아니라 null입니다. 플랭크는 곧게 버틴 시간(초, 내림)입니다.
  count: number | null;
  events: SetEvent[];
  equipment: Equipment;
  // 웹에서 저장한 기록은 입력하지 않은 무게가 null일 수 있습니다.
  loadKg?: number | null;
  // 사용자가 반복 수를 직접 입력한 세트입니다.
  manual?: boolean;
};

// 공용 판정 코드(live-coach.js)가 프레임마다 돌려주는 상태 중 앱이 쓰는 값입니다.
export type CoachState = {
  phase: string;
  count: number;
  held: number;
  // 마지막으로 알린 보류의 이유 코드(hold-reasons.js)입니다.
  holdReason?: string;
  cue?: string;
  warning: boolean;
  warningReason?: string;
  highlightDepth: boolean;
  reacquiring: boolean;
  leanIncreased: boolean;
  // 자세를 비교하지 않고 횟수만 세는 운동입니다.
  countOnly: boolean;
  // 반복 대신 버틴 시간을 재는 운동입니다(hold-coach.js). 이때 count는 초입니다.
  hold?: boolean;
  // 버티던 자세가 무너진 채 이어진 시간(초)입니다. 버틴 시간을 재는 운동에만 있습니다.
  brokenFor?: number;
  targetDepth?: number;
  currentDepth: number;
};

export type Coach = {
  push(frame: unknown, options?: { counting?: boolean }): CoachState;
  report(): { count: number | null; events: SetEvent[] };
};

export type SessionPhase =
  | 'loading' | 'positioning' | 'countdown' | 'active' | 'holding' | 'paused' | 'resting' | 'finished';
