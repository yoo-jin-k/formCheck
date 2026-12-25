// 운동 기록과 지난 목표를 휴대폰에 저장하고 읽습니다. 저장 형식은 웹, 서버와 같습니다.
import { loadPlan, savePlan } from '@formcheck/core/workout-records.js';

import { currentUser } from '../auth/api';
import { exerciseInfo } from '../workout/exerciseInfo';
import { defaultPlan, defaultTarget, exerciseName, fitTarget, isRecordOf } from '../workout/plan';
import type { ExerciseKey, SetResult, WorkoutPlan } from '../workout/types';
import type { WorkoutRecord } from './recordStore';
import { storage } from './storage';
import { recordStore, syncRecords } from './sync';

export type { WorkoutRecord } from './recordStore';

const listRecords = () => recordStore.visible(currentUser()?.id ?? null);

export const findRecord = (id: string) => listRecords().find(record => record.id === id);

// 휴대폰에 먼저 저장하고 이어서 서버로 보냅니다. 보내지 못해도 저장은 끝난 것이고 나중에 다시 보냅니다.
// 앨범 영상으로 센 기록은 목표 없이 세트 하나로 저장합니다.
export function saveRecord(plan: WorkoutPlan, sets: SetResult[], source: '실시간 코칭' | '영상 분석' = '실시간 코칭'): WorkoutRecord {
  const live = source === '실시간 코칭';
  const record = recordStore.save({
    exercise: exerciseName(plan),
    // 서버의 종목 코드와 같은 값입니다. 서버는 이름으로도 코드를 찾지만, 보내기 전에도 같은 종목을 찾을 수 있게 저장합니다.
    exerciseKey: plan.exercise,
    source,
    targetSets: live ? plan.targetSets : null,
    targetReps: live ? plan.targetReps : null,
    sets,
  }, currentUser()?.id ?? null);
  syncRecords();
  return record;
}

const loadsOf = (record: WorkoutRecord) => record.sets.flatMap(set => (set.loadKg == null ? [] : [set.loadKg]));

const recordsOf = (exercise: ExerciseKey) => listRecords().filter(record => isRecordOf(exercise, record.exercise, record.exerciseKey));

export function bestLoad(exercise: ExerciseKey): number | null {
  const loads = recordsOf(exercise).flatMap(loadsOf);
  return loads.length ? Math.max(...loads) : null;
}

// 지난번에 쓴 목표와 무게를 기본값으로 채워 입력을 줄입니다.
export function initialPlan(exercise: ExerciseKey): WorkoutPlan {
  const saved = loadPlan(storage, exercise) as { sets: number; reps: number; restSeconds?: number } | null;
  const last = recordsOf(exercise)[0];
  const { load } = exerciseInfo[exercise];
  // 맨몸 운동은 늘 0kg이고, 덤벨 운동은 기록이 없으면 맨몸(0kg)부터 시작합니다. 바벨 운동은 예전처럼 비워 둡니다.
  const fallback = load === 'barbell' ? null : 0;
  return {
    exercise,
    loadKg: load === 'bodyweight' ? 0 : last ? loadsOf(last).at(-1) ?? fallback : fallback,
    targetReps: saved ? fitTarget(exercise, saved.reps) : defaultTarget(exercise),
    targetSets: saved?.sets ?? defaultPlan.targetSets,
    restSeconds: saved?.restSeconds ?? defaultPlan.restSeconds,
  };
}

export function rememberPlan({ exercise, targetSets, targetReps, restSeconds }: WorkoutPlan) {
  savePlan(storage, { sets: targetSets, reps: targetReps, restSeconds }, exercise);
}
