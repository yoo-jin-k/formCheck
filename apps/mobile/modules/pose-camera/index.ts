// 아이폰 카메라와 기기 안 자세 인식을 JS 화면에 연결하는 모듈의 진입점입니다.
export { default as PoseCameraView } from './src/PoseCameraView';
export { default as VideoClipView } from './src/VideoClipView';
export {
  analyzeVideo,
  cancelVideoAnalysis,
  clearRecordings,
  deleteVideo,
  discardPickedVideo,
  discardSetRecordings,
  exportVideo,
  getPermissionStatus,
  getRecordings,
  keepPickedVideo,
  keepRecordings,
  listVideos,
  pickVideo,
  playVideo,
  readAlbumReview,
  requestPermission,
} from './src/PoseCameraModule';
export type * from './src/PoseCamera.types';
