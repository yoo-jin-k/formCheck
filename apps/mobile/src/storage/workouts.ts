// 운동 기록과 지난 목표를 휴대폰에 저장하고 읽습니다. 저장 형식은 웹, 서버와 같습니다.
import { listWorkouts, loadPlan, savePlan, saveWorkout } from '@formcheck/core/workout-records.js';

import { defaultPlan, exerciseName } from '../workout/plan';
import type { SetResult, WorkoutPlan } from '../workout/types';
import { storage } from './storage';

export type WorkoutRecord = {
  id: string;
  day: string;
  createdAt: string;
  exercise: string;
  source: string;
  targetSets: number;
  targetReps: number;
  sets: SetResult[];
};

// 최근 날짜가 먼저 오고, 같은 날짜에서는 나중에 저장한 기록이 먼저 옵니다.
export function listRecords(): WorkoutRecord[] {
  return (listWorkouts(storage) as WorkoutRecord[])
    .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt));
}

export function saveRecord(plan: WorkoutPlan, sets: SetResult[]) {
  saveWorkout(storage, {
    exercise: exerciseName(plan.loadKg),
    source: '실시간 코칭',
    targetSets: plan.targetSets,
    targetReps: plan.targetReps,
    sets,
  });
}

const loadsOf = (record: WorkoutRecord) => record.sets.flatMap(set => (set.loadKg === undefined ? [] : [set.loadKg]));

export function bestLoad(): number | null {
  const loads = listRecords().flatMap(loadsOf);
  return loads.length ? Math.max(...loads) : null;
}

// 지난번에 쓴 목표와 무게를 기본값으로 채워 입력을 줄입니다.
export function initialPlan(): WorkoutPlan {
  const saved = loadPlan(storage) as { sets: number; reps: number; restSeconds?: number } | null;
  const last = listRecords()[0];
  return {
    loadKg: last ? loadsOf(last).at(-1) ?? null : null,
    targetReps: saved?.reps ?? defaultPlan.targetReps,
    targetSets: saved?.sets ?? defaultPlan.targetSets,
    restSeconds: saved?.restSeconds ?? defaultPlan.restSeconds,
  };
}

export function rememberPlan({ targetSets, targetReps, restSeconds }: WorkoutPlan) {
  savePlan(storage, { sets: targetSets, reps: targetReps, restSeconds });
}
