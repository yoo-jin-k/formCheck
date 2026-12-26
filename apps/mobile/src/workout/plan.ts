// 세트 설정의 범위와 기본값입니다. 서버가 받는 범위와 같습니다.
import { equipmentOf, exerciseInfo } from './exerciseInfo';
import type { Equipment, ExerciseKey, WorkoutPlan } from './types';

export const planLimits = {
  loadKg: { min: 0, max: 1000, step: 2.5 },
  targetReps: { min: 1, max: 100, step: 1 },
  targetSets: { min: 1, max: 20, step: 1 },
  restSeconds: { min: 0, max: 600, step: 5 },
} as const;

export const defaultPlan: WorkoutPlan = { exercise: 'squat', loadKg: null, targetReps: 8, targetSets: 3, restSeconds: 90 };

// 플랭크의 목표 시간(초)입니다. 서버와 공용 코드가 받는 목표 범위(1~100)를 그대로 쓰므로 100초까지입니다.
// 입문자가 처음 버티는 시간이 보통 20~30초라 30초부터 시작합니다(추정).
const holdLimits = { min: 10, max: 100, step: 5 } as const;
const defaultHoldSeconds = 30;

// 운동별 목표 반복(플랭크는 목표 시간)의 범위입니다.
export const targetLimits = (exercise: ExerciseKey) => (exerciseInfo[exercise].hold ? holdLimits : planLimits.targetReps);

export const defaultTarget = (exercise: ExerciseKey) => (exerciseInfo[exercise].hold ? defaultHoldSeconds : defaultPlan.targetReps);

// 다른 범위로 저장된 값(예: 예전에 쓴 8회)을 이 운동의 범위 안으로 맞춥니다.
export function fitTarget(exercise: ExerciseKey, value: number): number {
  const { min, max, step } = targetLimits(exercise);
  return Math.min(max, Math.max(min, Math.round(value / step) * step));
}

// 지난 최고 무게의 이 비율부터 무거운 세트로 보고 긴 휴식을 권합니다.
const heavyRatio = 0.85;
// 지난 최고 무게보다 이 비율을 넘게 무거우면 60을 600으로 쓴 것 같은 오타인지 한 번 확인합니다.
const suspiciousRatio = 1.3;

export function isHeavy(loadKg: number | null, bestKg: number | null): boolean {
  return Boolean(loadKg && bestKg && loadKg >= bestKg * heavyRatio);
}

export function isSuspiciousLoad(loadKg: number | null, bestKg: number | null): boolean {
  return Boolean(loadKg && bestKg && loadKg > bestKg * suspiciousRatio);
}

// 입력한 글자를 무게로 바꿉니다. 빈칸은 null(입력 안 함), 잘못된 값은 undefined입니다.
export function parseLoad(text: string): number | null | undefined {
  const value = text.trim().replace(',', '.');
  if (!value) return null;
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(value)) return undefined;
  const load = Number(value);
  return load <= planLimits.loadKg.max ? load : undefined;
}

// 무게를 0으로 두면 맨몸으로 봅니다. 화면과 저장 기록의 종목 이름도 같은 기준을 씁니다.
export function exerciseName({ exercise, loadKg }: Pick<WorkoutPlan, 'exercise' | 'loadKg'>): string {
  return exercise === 'squat' && loadKg === 0 ? '맨몸 스쿼트' : exerciseInfo[exercise].title;
}

// 저장된 기록이 이 운동인지 확인합니다. 지난번 무게와 최고 무게를 운동별로 찾을 때 씁니다.
// 서버에서 받은 기록과 이 앱이 저장한 기록에는 종목 코드가 있어 코드로 비교합니다.
// 코드가 없는 예전 기록은 이름 끝 글자로 판단합니다.
export function isRecordOf(exercise: ExerciseKey, recordName: string, recordKey?: string): boolean {
  if (recordKey) return recordKey === exercise;
  // 사이드 플랭크 이름도 플랭크로 끝나므로 코드가 없는 기록은 먼저 구분합니다.
  if (recordName.endsWith(exerciseInfo.sideplank.recordSuffix)) return exercise === 'sideplank';
  return recordName.endsWith(exerciseInfo[exercise].recordSuffix);
}

export function equipmentFor(exercise: ExerciseKey, loadKg: number | null): Equipment {
  return equipmentOf(exercise, loadKg);
}

// 맨몸으로만 하는 운동은 무게를 받지 않고 0kg(맨몸)으로 고정합니다.
export const takesLoad = (exercise: ExerciseKey) => exerciseInfo[exercise].load !== 'bodyweight';

export function formatLoad(loadKg: number | null | undefined): string {
  if (loadKg === 0) return '맨몸';
  return loadKg == null ? '무게 미입력' : `${loadKg}kg`;
}
