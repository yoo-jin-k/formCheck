// 녹화 영상에 그릴 관절 선과 반복 수를 만듭니다. 화면의 관절 표시(PoseOverlay)와 같은 관절만 씁니다.
import { jointVisible } from '@formcheck/core/squat.js';

import type { RecordingOverlay } from '../../modules/pose-camera';
import type { PoseFrame } from './frame';
import { bodyConnections, bodyJoints } from './skeleton';

// unit은 반복 수(회) 또는 버틴 시간(초)의 단위입니다.
export function recordingOverlay(frame: PoseFrame, count: number, targetReps: number, unit: '회' | '초' = '회'): RecordingOverlay {
  const { pose } = frame;
  const seen = (index: number) => Boolean(pose && jointVisible(pose[index]));
  const position = (index: number) => [pose![index].x, pose![index].y];
  return {
    time: frame.time,
    lines: bodyConnections.filter(([from, to]) => seen(from) && seen(to)).flatMap(([from, to]) => [...position(from), ...position(to)]),
    points: bodyJoints.filter(seen).flatMap(position),
    dimmed: Boolean(frame.reason),
    label: `${count} / ${targetReps}${unit}`,
  };
}
