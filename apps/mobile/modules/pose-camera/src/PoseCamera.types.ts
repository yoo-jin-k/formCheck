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

// 아직 저장하지 않은 운동 영상입니다. bytes는 전체 파일 크기입니다.
export type Recordings = { count: number; bytes: number };

// 기록에 저장한 영상 하나입니다. 세트를 멈췄다 이어 찍으면 같은 세트에 여러 개가 생깁니다.
// 앨범에서 불러와 센 영상은 이름이 album.으로 시작하고 set이 0입니다. path는 구간 재생 화면(VideoClipView)에 넘기는 파일 경로입니다.
// offset은 실시간 운동 영상에서 그 세트 판정 시각(초)을 영상 시각으로 바꿀 때 빼는 값입니다. 모르면 null입니다(예전 영상, 앨범 영상).
// width와 height는 바로 세운 뒤의 크기(픽셀)이고, 읽지 못하면 0입니다.
export type WorkoutVideo = {
  name: string; set: number; seconds: number; bytes: number; path: string; offset: number | null; width: number; height: number;
};

// 녹화 영상에 그릴 관절 선과 반복 수입니다. 좌표는 0~1이고, lines는 [x1, y1, x2, y2], points는 [x, y]를 이어 붙인 값입니다.
export type RecordingOverlay = { time: number; lines: number[]; points: number[]; dimmed: boolean; label: string };

export type PermissionStatus = 'granted' | 'denied' | 'undetermined';

export type PoseCameraViewProps = ViewProps & {
  facing?: 'front' | 'back';
  // false이면 카메라를 멈춥니다. 화면을 벗어날 때 꺼서 배터리와 발열을 줄입니다.
  active: boolean;
  // 녹화할 세트 번호입니다. 0이면 녹화하지 않습니다. 영상은 저장하기 전까지 앱의 임시 폴더에만 있습니다.
  recordingSet?: number;
  // 프레임마다 바뀌는 값입니다. 같은 시각의 영상 프레임에 그립니다.
  recordingOverlay?: RecordingOverlay | null;
  onPose?: (event: { nativeEvent: PoseEvent }) => void;
  onStatus?: (event: { nativeEvent: PoseStatusEvent }) => void;
};

// 앨범 영상에서 뽑은 관절입니다. 크기는 영상을 바로 세우고 분석용으로 줄인 뒤의 픽셀입니다.
export type VideoPoses = {
  width: number;
  height: number;
  // 영상 길이(초)입니다.
  duration: number;
  // 약 0.067초(초당 15번) 간격의 프레임입니다. timestamp는 영상 시작부터의 초입니다.
  frames: { timestamp: number; poses: NativeLandmark[][] }[];
};

// 앨범 영상 분석이 실패한 이유입니다. CANCELLED는 사용자가 멈춘 경우입니다.
export type VideoErrorCode = 'TOO_SHORT' | 'TOO_LONG' | 'NO_VIDEO' | 'READ_FAILED' | 'COPY_FAILED' | 'MODEL' | 'BUSY' | 'CANCELLED';
