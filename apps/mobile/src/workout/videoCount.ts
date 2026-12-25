// 앨범 영상에서 뽑은 관절로 반복을 셉니다. 실시간 운동과 같은 사람 고르기, 측정, 집계 코드를 같은 순서로 씁니다.
// 화면과 저장에 의존하지 않아 Node 테스트로 확인합니다.
import { exercises } from '@formcheck/core/exercises.js';
import { createLiveCoach } from '@formcheck/core/live-coach.js';

import type { VideoPoses } from '../../modules/pose-camera';
import { createFrameReader } from '../pose/frame';
import { equipmentFor } from './plan';
import type { Coach, CoachState, ExerciseKey, SetResult } from './types';

export type VideoCount = {
  result: SetResult;
  // 시작 자세를 찾아 세기 시작한 영상 시각(초)입니다. 끝까지 찾지 못했으면 null입니다.
  startedAt: number | null;
  // 판정을 가장 오래 멈춘 이유 코드입니다(hold-reasons.js). 멈춘 적이 없으면 null입니다.
  mainHoldReason: string | null;
  // 기록의 시각(초)은 첫 프레임을 0으로 셉니다. 여기에 더하면 영상 시작부터의 시각이 됩니다.
  offset: number;
};

export function countVideo(exercise: ExerciseKey, loadKg: number | null, video: VideoPoses): VideoCount {
  const reader = createFrameReader(exercise);
  const coach = (createLiveCoach as (exercise: unknown) => Coach)(exercises[exercise]);
  let state: CoachState | null = null;
  let startedAt: number | null = null;
  const holds = new Map<string, number>();
  for (const { timestamp, poses } of video.frames) {
    // 세기 시작하기 전에는 가장 크게 보이는 사람을 계속 다시 고릅니다(실시간 운동과 같음).
    const searching = state === null || state.phase === 'positioning';
    const frame = reader.read({ timestamp, poses, width: video.width, height: video.height }, searching);
    state = coach.push(frame);
    if (startedAt === null && state.phase === 'active') startedAt = timestamp;
    if (startedAt !== null && frame.reason) holds.set(frame.reason, (holds.get(frame.reason) ?? 0) + 1);
  }
  const report = coach.report();
  // 시작 자세를 끝까지 찾지 못했거나, 몸을 놓쳐 한 번도 세지 못했다면 0회가 아니라 측정하지 못한 것입니다.
  const unmeasured = startedAt === null || report.count === null || (report.count === 0 && Boolean(state?.held));
  const result: SetResult = { ...report, count: unmeasured ? null : report.count, equipment: equipmentFor(exercise, loadKg) };
  if (loadKg !== null) result.loadKg = loadKg;
  const mainHoldReason = [...holds].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { result, startedAt, mainHoldReason, offset: video.frames[0]?.timestamp ?? 0 };
}
