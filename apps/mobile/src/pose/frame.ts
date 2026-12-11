// 기기에서 받은 관절 좌표를 웹과 같은 판정 프레임으로 바꿉니다.
// 측정과 보류 사유 판단은 웹과 함께 쓰는 공용 코드(pose-frame.js)에 맡기고, 여기서는 형식만 맞춥니다.
import { exercises } from '@formcheck/core/exercises.js';
import {
  filterLivePoseCandidates,
  frameFromCandidates,
  invertedTorso,
  validateLiveFrame,
} from '@formcheck/core/pose-frame.js';

import type { NativeLandmark, PoseEvent } from '../../modules/pose-camera';

export type Landmark = { x: number; y: number; z: number; visibility: number };

export type PoseFrame = {
  time: number;
  angle: number | null;
  position?: { torsoLean?: number | null; [key: string]: unknown } | null;
  pose?: Landmark[] | null;
  reason?: string | null;
  recoverable?: boolean;
};

// 모듈은 전송량을 줄이려고 관절을 [x, y, z, visibility] 배열로 보내므로, 웹과 같은 객체 형식으로 풉니다.
const toLandmarks = (pose: NativeLandmark[]): Landmark[] =>
  pose.map(([x, y, z, visibility]) => ({ x, y, z, visibility }));

// 웹 실시간 코칭(live-camera.js)과 같은 순서로 후보 선택, 측정, 몸통 방향 검증을 거칩니다.
export function toSquatFrame(event: PoseEvent): PoseFrame {
  const candidates = filterLivePoseCandidates(event.poses.map(toLandmarks));
  const frame = frameFromCandidates(candidates, event.width, event.height, event.timestamp, exercises.squat);
  return validateLiveFrame(frame, invertedTorso(frame));
}
