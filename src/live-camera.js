import { exercises } from './exercises.js';
import { mostVisibleSide } from './squat.js';

const minimumFrameInterval = 125;

export function cameraErrorMessage(error) {
  const messages = {
    NotAllowedError: '카메라 권한을 허용한 뒤 다시 시작해주세요.',
    NotFoundError: '연결된 카메라가 없습니다. 카메라를 연결하고 다시 시작해주세요.',
    NotReadableError: '카메라를 열 수 없습니다. 다른 앱에서 카메라를 사용 중인지 확인해주세요.',
    AbortError: '카메라 연결이 중단됐습니다. 다시 시작해주세요.',
  };
  return messages[error.name] ?? '카메라 또는 자세 추정 모델을 시작할 수 없습니다. 연결을 확인하고 다시 시작해주세요.';
}

export function filterLivePoseCandidates(landmarks) {
  if (landmarks.length < 2) return landmarks;
  // 한쪽 어깨와 골반이 모두 확인되는 후보는 화면에 일부만 보여도 별도 인물로 취급합니다.
  return landmarks.filter(candidate => mostVisibleSide(candidate, [[11, 23], [12, 24]]));
}

export function validateLiveFrame(frame, invertedTorso) {
  // 측면에서 가려지기 쉬운 얼굴과 발끝은 스쿼트 집계에 필요한 관절이 아닙니다.
  if (!invertedTorso) return frame;
  return { ...frame, reason: '몸통 방향 추정 불안정', pose: null, angle: null, position: null };
}

// 카메라 권한, MediaPipe 초기화, 프레임 공급과 자원 해제를 한 세션으로 관리합니다.
export function startLiveCamera({ video, signal, onStatus, onPreview, onFrame, onError }) {
  let stream;
  let detector;
  let callback;
  let previewTimeout;
  let lastFrameTime = -Infinity;
  const hasVideoCallback = typeof video.requestVideoFrameCallback === 'function';
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  let stopped = false;

  // 취소 또는 오류가 반복되어도 카메라 트랙과 분석 자원을 안전하게 정리합니다.
  function close() {
    if (!stopped) {
      stopped = true;
      signal.removeEventListener('abort', close);
      clearTimeout(previewTimeout);
      if (callback !== undefined) {
        if (hasVideoCallback) video.cancelVideoFrameCallback(callback);
        else cancelAnimationFrame(callback);
      }
      video.pause();
      video.srcObject = null;
    }
    // 권한 응답이나 모델 초기화가 취소보다 늦게 끝나도 반환된 자원을 정리합니다.
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    detector?.close();
    detector = undefined;
  }

  function fail(error) {
    if (stopped) return;
    close();
    onError(error);
  }

  async function start() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        const error = new Error('보안 연결에서 카메라를 사용할 수 있습니다. localhost 또는 HTTPS로 접속해주세요.');
        error.name = 'CameraUnavailable';
        throw error;
      }
      onStatus('카메라 권한을 확인하는 중입니다.');
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
      });
      if (stopped) return close();
      for (const track of stream.getVideoTracks()) {
        track.addEventListener('ended', () => fail(new DOMException('', 'NotReadableError')), { once: true });
      }
      video.srcObject = stream;
      onPreview();
      onStatus('카메라 영상을 여는 중입니다.');
      previewTimeout = setTimeout(() => fail(new DOMException('', 'NotReadableError')), 10000);
      await video.play();
      clearTimeout(previewTimeout);
      if (stopped) return close();

      onStatus('관절 추정 모델을 불러오는 중입니다.');
      const pose = await import('./pose.js');
      if (stopped) return close();
      detector = await pose.createPoseDetector(signal);
      if (stopped) return close();
      const exercise = exercises.squat;

      function schedule() {
        callback = hasVideoCallback
          ? video.requestVideoFrameCallback((_, metadata) => sample(metadata.mediaTime * 1000))
          : requestAnimationFrame(() => sample(video.currentTime * 1000));
      }

      function sample(time) {
        if (stopped) return;
        try {
          if (time - lastFrameTime >= minimumFrameInterval && video.videoWidth && video.videoHeight) {
            lastFrameTime = time;
            const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
            const width = Math.round(video.videoWidth * scale);
            const height = Math.round(video.videoHeight * scale);
            if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width;
              canvas.height = height;
            }
            context.drawImage(video, 0, 0, width, height);
            const measured = pose.detectFrame(detector, canvas, time / 1000, time, exercise, filterLivePoseCandidates);
            const frame = validateLiveFrame(measured, pose.invertedTorso(measured));
            onFrame(frame, pose.connections, width, height);
          }
          if (!stopped) schedule();
        } catch (error) {
          fail(error);
        }
      }

      onStatus('측면에서 머리부터 발끝까지 보이게 서주세요.');
      schedule();
    } catch (error) {
      fail(error);
    }
  }

  signal.addEventListener('abort', close, { once: true });
  if (signal.aborted) close();
  else void start();
  return close;
}
