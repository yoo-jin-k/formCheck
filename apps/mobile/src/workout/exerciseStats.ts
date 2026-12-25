// 종목 하나의 기록을 운동한 날짜순으로 모아 그래프에 쓸 값을 계산합니다(F-14).
// 측정하지 못한 값은 0으로 채우지 않고 null로 둬서 그래프에 빈칸으로 보이게 합니다.
import { exerciseLabel } from '@formcheck/core/workout-records.js';

import type { WorkoutRecord } from '../storage/recordStore';
import { parseDay } from '../utils/dates';
import { summarizeSet } from './setSummary';

export type Period = '4w' | '3m' | 'all';

export const periods: readonly { value: Period; label: string }[] = [
  { value: '4w', label: '4주' },
  { value: '3m', label: '3개월' },
  { value: 'all', label: '전체' },
];

// 기간의 날 수입니다. 전체는 제한이 없습니다.
const periodDays: Record<Period, number | null> = { '4w': 28, '3m': 91, all: null };

export type WorkoutPoint = {
  id: string;
  day: string;
  // 그날 세트 중 가장 무거운 무게(kg)입니다. 맨몸이거나 무게를 입력하지 않았으면 null입니다.
  topLoadKg: number | null;
  // 센 반복과 직접 입력한 반복의 합입니다. 측정하지 못한 세트는 더하지 않습니다.
  reps: number;
  // 무게 x 반복의 합(kg)입니다. 무게가 있는 세트만 더하고, 하나도 없으면 null입니다.
  volumeKg: number | null;
  // 첫 반복과 비슷한 깊이로 마친 반복의 비율(%)입니다. 깊이를 재는 운동(스쿼트)만 있고 나머지는 null입니다.
  depthKeptPercent: number | null;
  // 깊이를 잰 반복 수와 그중 깊이를 유지한 반복 수입니다. 기간 전체 비율을 계산할 때 씁니다.
  depthMeasured: number;
  depthKept: number;
  unmeasuredSets: number;
};

export type ExerciseGroup = { name: string; workouts: number; lastDay: string };

export type ExerciseTrend = {
  points: WorkoutPoint[];
  workouts: number;
  bestLoadKg: number | null;
  totalReps: number;
  // 기간의 첫 무게 기록과 마지막 무게 기록의 차이(kg)입니다. 무게 기록이 둘보다 적으면 null입니다.
  loadChangeKg: number | null;
  // 기간 전체의 깊이 유지 비율(%)입니다.
  depthKeptPercent: number | null;
};

// 기록 화면의 "종목별 분석"에 보여 줄 종목 목록입니다. 최근에 한 종목이 앞에 옵니다.
export function exerciseGroups(records: WorkoutRecord[]): ExerciseGroup[] {
  const groups = new Map<string, ExerciseGroup>();
  for (const record of records) {
    const name = exerciseLabel(record.exercise);
    const group = groups.get(name) ?? { name, workouts: 0, lastDay: record.day };
    group.workouts += 1;
    if (record.day > group.lastDay) group.lastDay = record.day;
    groups.set(name, group);
  }
  return [...groups.values()].sort((a, b) => b.lastDay.localeCompare(a.lastDay) || a.name.localeCompare(b.name));
}

export function workoutPoint(record: WorkoutRecord): WorkoutPoint {
  let topLoadKg: number | null = null;
  let reps = 0;
  let volume = 0;
  let weighted = false;
  let kept = 0;
  let measuredDepths = 0;
  let unmeasuredSets = 0;
  for (const set of record.sets) {
    if (set.count === null) {
      unmeasuredSets += 1;
      continue;
    }
    reps += set.count;
    const load = set.loadKg;
    if (load != null && load > 0) {
      topLoadKg = Math.max(topLoadKg ?? 0, load);
      volume += load * set.count;
      weighted = true;
    }
    // 직접 입력한 세트는 반복별 깊이가 없어 비율 계산에서 자연히 빠집니다.
    const summary = summarizeSet(set);
    kept += summary.keptDepth;
    measuredDepths += summary.repetitions.length;
  }
  return {
    id: record.id,
    day: record.day,
    topLoadKg,
    reps,
    volumeKg: weighted ? Math.round(volume) : null,
    depthKeptPercent: measuredDepths ? Math.round((kept / measuredDepths) * 100) : null,
    depthMeasured: measuredDepths,
    depthKept: kept,
    unmeasuredSets,
  };
}

export function exerciseTrend(records: WorkoutRecord[], name: string, period: Period, today: Date): ExerciseTrend {
  const days = periodDays[period];
  const from = days === null ? null : new Date(today.getFullYear(), today.getMonth(), today.getDate() - days + 1);
  const points = records
    .filter(record => exerciseLabel(record.exercise) === name && (from === null || parseDay(record.day) >= from))
    // 같은 날 두 번 했으면 저장한 순서대로 둡니다.
    .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt))
    .map(workoutPoint);
  const loads = points.flatMap(point => (point.topLoadKg === null ? [] : [point.topLoadKg]));
  const kept = points.reduce((sum, point) => sum + point.depthKept, 0);
  const measured = points.reduce((sum, point) => sum + point.depthMeasured, 0);
  return {
    points,
    workouts: points.length,
    bestLoadKg: loads.length ? Math.max(...loads) : null,
    totalReps: points.reduce((sum, point) => sum + point.reps, 0),
    loadChangeKg: loads.length >= 2 ? Math.round((loads.at(-1)! - loads[0]) * 10) / 10 : null,
    depthKeptPercent: measured ? Math.round((kept / measured) * 100) : null,
  };
}

// 그래프 아래 날짜 표기입니다. "12/3"처럼 짧게 씁니다.
export function shortDay(day: string): string {
  const date = parseDay(day);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}
