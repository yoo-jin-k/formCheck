// 세트 설정의 범위와 기본값입니다. 서버가 받는 범위와 같습니다.
import type { Equipment, WorkoutPlan } from './types';

export const planLimits = {
  loadKg: { min: 0, max: 1000, step: 2.5 },
  targetReps: { min: 1, max: 100, step: 1 },
  targetSets: { min: 1, max: 20, step: 1 },
  restSeconds: { min: 0, max: 600, step: 15 },
} as const;

export const defaultPlan: WorkoutPlan = { loadKg: null, targetReps: 8, targetSets: 3, restSeconds: 90 };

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
export function exerciseName(loadKg: number | null): string {
  return loadKg === 0 ? '맨몸 스쿼트' : '백스쿼트';
}

export function equipmentFor(loadKg: number | null): Equipment {
  return loadKg === 0 ? '맨몸' : '바벨';
}

export function formatLoad(loadKg: number | null | undefined): string {
  if (loadKg === 0) return '맨몸';
  return loadKg == null ? '무게 미입력' : `${loadKg}kg`;
}
