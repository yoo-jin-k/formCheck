// 카메라와 인식 모델의 준비 상태를 지켜보고, 실패하면 이유를 알려 줍니다.
import { useCallback, useEffect, useState } from 'react';

import type { PoseStatusEvent } from '../../../../modules/pose-camera';
import type { SessionPhase } from '../../../workout/types';
import type { CameraFailure } from './cameraFailure';

// 이 시간 안에 준비되지 않으면 실패로 보고 다시 시도할 수 있게 합니다.
const modelTimeout = 30_000;
const firstFrameTimeout = 10_000;

type Options = { phase: SessionPhase; hasFrame: boolean; active: boolean; onReady: () => void };

export function useCameraStatus({ phase, hasFrame, active, onReady }: Options) {
  const [failure, setFailure] = useState<CameraFailure | null>(null);
  // 값을 바꾸면 카메라 화면을 새로 만들어 처음부터 다시 시도합니다.
  const [attempt, setAttempt] = useState(0);
  const waitingModel = phase === 'loading';
  const waitingFrame = phase === 'positioning' && !hasFrame;

  useEffect(() => {
    if (failure || !active || (!waitingModel && !waitingFrame)) return;
    const timer = setTimeout(() => setFailure(waitingModel ? 'model' : 'camera'), waitingModel ? modelTimeout : firstFrameTimeout);
    return () => clearTimeout(timer);
  }, [failure, active, waitingModel, waitingFrame, attempt]);

  // 늦게라도 첫 화면이 나오면 카메라가 열린 것이므로 실패 안내를 지웁니다.
  useEffect(() => {
    if (hasFrame) setFailure(null);
  }, [hasFrame]);

  const onStatus = useCallback((status: PoseStatusEvent) => {
    if (status.state === 'error') setFailure(status.cause ?? 'model');
    if (status.state !== 'ready') return;
    // 모델 준비가 늦게 끝난 경우만 실패를 지웁니다. 카메라를 열지 못한 문제는 모델이 준비돼도 그대로이기 때문입니다.
    setFailure(current => (current === 'camera' ? current : null));
    onReady();
  }, [onReady]);

  const retry = useCallback(() => {
    setFailure(null);
    setAttempt(current => current + 1);
  }, []);

  return { failure, attempt, onStatus, retry };
}
