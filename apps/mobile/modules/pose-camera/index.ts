// 아이폰 카메라와 기기 안 자세 인식을 JS 화면에 연결하는 모듈의 진입점입니다.
export { default as PoseCameraView } from './src/PoseCameraView';
export { getPermissionStatus, requestPermission } from './src/PoseCameraModule';
export type * from './src/PoseCamera.types';
