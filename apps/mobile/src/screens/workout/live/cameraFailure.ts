// 카메라 화면을 시작하지 못한 이유와 안내 문구입니다. 이유마다 사용자가 할 일이 다릅니다.
export type CameraFailure = 'camera' | 'model';

export const failureGuides: Record<CameraFailure, { title: string; description: string }> = {
  camera: { title: '카메라를 열 수 없어요', description: '다른 앱이 카메라를 쓰고 있는지 확인하고 다시 시도해 주세요.' },
  model: { title: '자세 인식 준비에 실패했어요', description: '인터넷 연결을 확인하고 다시 시도해 주세요.' },
};
