import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import wasmLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';
import scalarLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url';
import scalarBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url';
import { frameFromCandidates, invertedTorso, measurePose } from './pose-frame.js';

export { invertedTorso };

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

// 모델 출력에서 인물 후보를 고른 뒤, 판정은 웹과 앱이 함께 쓰는 pose-frame.js에 맡깁니다.
export function detectFrame(detector, image, time, timestamp, exercise, selectCandidates) {
  const { landmarks } = detector.detectForVideo(image, timestamp);
  const candidates = selectCandidates ? selectCandidates(landmarks) : landmarks;
  return frameFromCandidates(candidates, image.width, image.height, time, exercise);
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
