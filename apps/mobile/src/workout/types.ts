// 운동 한 번을 이루는 값의 형식입니다. 화면, 저장, 판정이 모두 이 형식을 함께 씁니다.

export type Equipment = '맨몸' | '바벨';

export type WorkoutPlan = {
  // 무게를 입력하지 않으면 null이고, 0은 맨몸을 뜻합니다.
  loadKg: number | null;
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
  // 인식하지 못한 세트는 0이 아니라 null입니다.
  count: number | null;
  events: SetEvent[];
  equipment: Equipment;
  loadKg?: number;
  // 사용자가 반복 수를 직접 입력한 세트입니다.
  manual?: boolean;
};

// 공용 판정 코드(live-coach.js)가 프레임마다 돌려주는 상태 중 앱이 쓰는 값입니다.
export type CoachState = {
  phase: string;
  count: number;
  held: number;
  cue?: string;
  warning: boolean;
  warningReason?: string;
  highlightDepth: boolean;
  reacquiring: boolean;
  leanIncreased: boolean;
  targetDepth?: number;
  currentDepth: number;
};

export type Coach = {
  push(frame: unknown, options?: { counting?: boolean }): CoachState;
  report(): { count: number | null; events: SetEvent[] };
};

export type SessionPhase =
  | 'loading' | 'positioning' | 'countdown' | 'active' | 'holding' | 'paused' | 'resting' | 'finished';
