// 휴대폰에 기억해 두는 사용자 설정입니다.
import { loadVoiceMode as load, saveVoiceMode as save } from '@formcheck/core/voice-cues.js';

import { storage } from './storage';

export type VoiceMode = 'off' | 'count' | 'full';
export const voiceLabels: Record<VoiceMode, string> = { off: '끄기', count: '횟수와 휴식', full: '전체 안내' };

export const loadVoiceMode = () => load(storage) as VoiceMode;
export const saveVoiceMode = (mode: VoiceMode) => save(storage, mode);

const guideHiddenKey = 'formcheck.camera-guide-hidden.v1';

export const isCameraGuideHidden = () => storage.getItem(guideHiddenKey) === 'true';
export const setCameraGuideHidden = (hidden: boolean) => storage.setItem(guideHiddenKey, String(hidden));
