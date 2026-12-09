import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import wasmLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';
import scalarLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url';
import scalarBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url';
import { kneeAngle } from './squat.js';

const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// 영상과 이미지 재측정에 쓰는 모델을 초기화합니다. 생성 후에는 호출자가 자원을 해제합니다.
export async function createPoseDetector(signal, runningMode = 'VIDEO') {
  const response = await fetch(modelAssetPath, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error('자세 추정 모델을 불러올 수 없습니다.');
  const modelAssetBuffer = new Uint8Array(await response.arrayBuffer());
  signal.throwIfAborted();
  const simd = await FilesetResolver.isSimdSupported();
  return PoseLandmarker.createFromOptions({
    wasmLoaderPath: simd ? wasmLoader : scalarLoader,
    wasmBinaryPath: simd ? wasmBinary : scalarBinary,
  }, {
    baseOptions: { modelAssetBuffer },
    runningMode,
    numPoses: 2,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

// 관절 좌표를 운동별 측정값으로 변환하고 필요한 관절이 없으면 보류 사유를 반환합니다.
function measurePose(pose, width, height, time, exercise) {
  const knee = kneeAngle(pose, width, height);
  const position = exercise.measure(pose, width, height, knee);
  const angle = position?.angle ?? null;
  const reason = angle === null || !position ? '필수 관절 가림·잘림 또는 낮은 신뢰도' : null;
  return { time, angle, position, pose, reason, recoverable: reason !== null };
}

// 모델 출력에서 인물 후보를 확인하고 단일 인물 프레임만 운동 규칙으로 평가합니다.
export function detectFrame(detector, image, time, timestamp, exercise, selectCandidates) {
  const { landmarks } = detector.detectForVideo(image, timestamp);
  const candidates = selectCandidates ? selectCandidates(landmarks) : landmarks;
  if (candidates.length !== 1) {
    return {
      time, angle: null, reason: candidates.length ? '여러 사람 감지' : '사람 미검출',
      recoverable: !candidates.length && Boolean(exercise.canReconnect),
    };
  }
  return measurePose(candidates[0], image.width, image.height, time, exercise);
}

export function invertedTorso(sample) {
  const pose = sample.pose;
  return Boolean(pose && pose[11].y > pose[23].y && pose[12].y > pose[24].y);
}

// 영상 경계에 여백을 붙여 몸통 방향을 재추정하고 이전 프레임과 연속되는 결과만 사용합니다.
export function retrySquatFrame(detector, padded, image, time, exercise, previousPose) {
  const center = (previousPose[23].x + previousPose[24].x) / 2;
  const cropWidth = Math.round(image.width * .7);
  const left = Math.round(Math.max(0, Math.min(image.width - cropWidth, center * image.width - cropWidth / 2)));
  const top = Math.round(image.height * .18);
  padded.width = cropWidth;
  padded.height = image.height + top;
  const context = padded.getContext('2d');
  context.fillStyle = '#555';
  context.fillRect(0, 0, padded.width, top);
  context.drawImage(image, left, 0, cropWidth, image.height, 0, top, cropWidth, image.height);
  const { landmarks } = detector.detect(padded);
  if (landmarks.length !== 1) return null;
  // 패딩 상태에서 추정한 좌표를 원래 영상 좌표계로 돌립니다.
  const restored = landmarks[0].map(point => ({
    ...point,
    x: (point.x * cropWidth + left) / image.width,
    y: (point.y * padded.height - top) / image.height,
  }));
  const sample = measurePose(restored, image.width, image.height, time, exercise);
  return sample.reason || invertedTorso(sample) ? null : sample;
}

export const connections = PoseLandmarker.POSE_CONNECTIONS;
