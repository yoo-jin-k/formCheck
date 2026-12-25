// 운동 중 녹화할 때와 저장을 물을 때 쓰는 계산입니다. 카메라와 화면에 접근하지 않습니다.
import type { SessionPhase } from './types';

// 녹화할 세트 번호입니다. 0이면 녹화하지 않습니다.
// 준비하는 모습까지 길게 남지 않도록 카운트다운부터 세트가 끝날 때까지만 녹화합니다.
export function recordingSet(enabled: boolean, phase: SessionPhase, setNumber: number): number {
  const exercising = phase === 'countdown' || phase === 'active' || phase === 'holding';
  return enabled && exercising ? setNumber : 0;
}

// 영상 길이를 0:42처럼 적습니다.
export function formatDuration(seconds: number): string {
  const total = Math.max(1, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// 1MB보다 작아도 0으로 보이지 않게 올림합니다.
export const formatSize = (bytes: number) => `${Math.ceil(bytes / (1024 * 1024))}MB`;
