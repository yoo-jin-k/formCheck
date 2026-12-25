// 세트 설정을 마친 뒤 갈 화면을 정합니다. 이미 허용한 권한, 답한 질문, 보지 않기로 한 안내는 건너뜁니다.
import { getPermissionStatus } from '../../../../modules/pose-camera';
import { isCameraGuideHidden, loadVideoChoice } from '../../../storage/settings';
import { exerciseInfo } from '../../../workout/exerciseInfo';
import type { ExerciseKey } from '../../../workout/types';

export function nextStep(exercise: ExerciseKey): 'CameraPermission' | 'VideoConsent' | 'CameraGuide' | 'LiveWorkout' {
  if (getPermissionStatus() !== 'granted') return 'CameraPermission';
  if (loadVideoChoice() === null) return 'VideoConsent';
  return isCameraGuideHidden(exerciseInfo[exercise].cameraSetup) ? 'LiveWorkout' : 'CameraGuide';
}
