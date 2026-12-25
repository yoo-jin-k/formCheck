// 기기에서 받은 관절 좌표를 웹과 같은 판정 프레임으로 바꿉니다.
// 측정과 보류 사유 판단은 웹과 함께 쓰는 공용 코드(pose-frame.js)에 맡기고, 여기서는 형식만 맞춥니다.
import { exercises } from '@formcheck/core/exercises.js';
import {
  frameFromCandidates,
  invertedTorso,
  validateLiveFrame,
} from '@formcheck/core/pose-frame.js';
import { createSubjectSelector } from '@formcheck/core/subject-selector.js';

import type { ExerciseKey } from '../workout/types';
import type { NativeLandmark, PoseEvent } from '../../modules/pose-camera';

export type Landmark = { x: number; y: number; z: number; visibility: number };

export type PoseFrame = {
  time: number;
  angle: number | null;
  // legEstimated는 다리가 가려져 무릎과 발목 위치를 짐작한 프레임입니다. 횟수를 이어 셀 때만 쓰고 각도는 보여 주지 않습니다.
  position?: { torsoLean?: number | null; legEstimated?: boolean; [key: string]: unknown } | null;
  pose?: Landmark[] | null;
  reason?: string | null;
  recoverable?: boolean;
};

// 화면에 보여 줄 관절 각도입니다. 짐작한 자세의 각도는 측정값이 아니므로 null입니다.
export const measuredAngle = (frame?: PoseFrame | null): number | null =>
  frame?.position?.legEstimated ? null : frame?.angle ?? null;

// 모듈은 전송량을 줄이려고 관절을 [x, y, z, visibility] 배열로 보내므로, 웹과 같은 객체 형식으로 풉니다.
const toLandmarks = (pose: NativeLandmark[]): Landmark[] =>
  pose.map(([x, y, z, visibility]) => ({ x, y, z, visibility }));

// 운동하는 사람 선택, 측정, 몸통 방향 검증을 차례로 거칩니다.
// 운동하는 사람을 프레임 사이에 이어서 따라가야 하므로, 카메라 화면마다 하나씩 만들어 씁니다.
export function createFrameReader(key: ExerciseKey) {
  const exercise = exercises[key];
  const subject = (createSubjectSelector as (exercise: unknown) => ReturnType<typeof createSubjectSelector>)(exercise);
  return {
    // searching은 세트를 시작하기 전이라 운동하는 사람을 아직 정하지 않은 때입니다.
    read(event: PoseEvent, searching = false): PoseFrame {
      const { width, height, timestamp } = event;
      const candidates = subject.select(event.poses.map(toLandmarks), width, height, timestamp, { searching });
      const frame = frameFromCandidates(candidates, width, height, timestamp, exercise);
      return validateLiveFrame(frame, invertedTorso(frame, exercise));
    },
    reset: subject.reset,
  };
}
