import type { ViewProps } from 'react-native';

// 관절 하나는 [x, y, z, visibility]입니다. x와 y는 프레임 너비와 높이 기준 0~1 정규화 좌표입니다.
export type NativeLandmark = [number, number, number, number];

export type PoseEvent = {
  // 카메라 프레임 시각(초)입니다. 반복 판정의 시간 기준으로 그대로 씁니다.
  timestamp: number;
  // 세로 화면 기준으로 회전한 프레임 크기(픽셀)입니다. 각도 계산에서 가로세로 비율을 복원하는 데 씁니다.
  width: number;
  height: number;
  // 인식한 사람별 관절 33개입니다. 사람이 없으면 빈 배열입니다.
  poses: NativeLandmark[][];
  // 프레임을 넘긴 뒤 결과가 나올 때까지 걸린 시간(ms)입니다.
  inferenceMs?: number;
};

export type PoseStatusEvent = {
  state: 'loadingModel' | 'ready' | 'error';
  message?: string;
  // 오류의 원인입니다. 카메라를 열지 못했는지, 인식 모델을 준비하지 못했는지 구분합니다.
  cause?: 'camera' | 'model';
};

export type PermissionStatus = 'granted' | 'denied' | 'undetermined';

export type PoseCameraViewProps = ViewProps & {
  facing?: 'front' | 'back';
  // false이면 카메라를 멈춥니다. 화면을 벗어날 때 꺼서 배터리와 발열을 줄입니다.
  active: boolean;
  onPose?: (event: { nativeEvent: PoseEvent }) => void;
  onStatus?: (event: { nativeEvent: PoseStatusEvent }) => void;
};
