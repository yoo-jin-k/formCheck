// 휴대폰에 기억해 두는 사용자 설정입니다.
import { loadVoiceMode as load, saveVoiceMode as save } from '@formcheck/core/voice-cues.js';

import type { CameraSetup } from '../workout/exerciseInfo';
import { storage } from './storage';

export type VoiceMode = 'off' | 'count' | 'full';
export const voiceLabels: Record<VoiceMode, string> = { off: '끄기', count: '횟수와 휴식', full: '전체 안내' };

export const loadVoiceMode = () => load(storage) as VoiceMode;
export const saveVoiceMode = (mode: VoiceMode) => save(storage, mode);

// 서서 하는 운동은 처음부터 쓰던 이름을 그대로 써서, 이미 숨긴 안내가 다시 나오지 않게 합니다.
const guideHiddenKeys: Record<CameraSetup, string> = {
  front: 'formcheck.camera-guide-hidden.front.v1',
  standing: 'formcheck.camera-guide-hidden.v1',
  lying: 'formcheck.camera-guide-hidden.lying.v1',
  floor: 'formcheck.camera-guide-hidden.floor.v1',
};

export const isCameraGuideHidden = (setup: CameraSetup) => storage.getItem(guideHiddenKeys[setup]) === 'true';
export const setCameraGuideHidden = (setup: CameraSetup, hidden: boolean) => storage.setItem(guideHiddenKeys[setup], String(hidden));

// v1은 묻지 않고 켜 둔 값이라 동의로 볼 수 없어 쓰지 않습니다.
const videoChoiceKey = 'formcheck.record-video.v2';

// 세트 영상을 남길지에 대한 답입니다. 아직 묻지 않았으면 null이고, 이때는 녹화하지 않습니다.
export function loadVideoChoice(): boolean | null {
  const saved = storage.getItem(videoChoiceKey);
  return saved === null ? null : saved === 'true';
}
export const saveVideoChoice = (record: boolean) => storage.setItem(videoChoiceKey, String(record));
