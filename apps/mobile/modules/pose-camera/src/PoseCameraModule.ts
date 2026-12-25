import { requireNativeModule } from 'expo';

import type { PermissionStatus, Recordings, VideoPoses, WorkoutVideo } from './PoseCamera.types';

type PoseCameraNativeModule = {
  getPermissionStatus(): PermissionStatus;
  requestPermission(): Promise<boolean>;
  getRecordings(): Promise<Recordings>;
  keepRecordings(record: string, origins: Record<string, number>): Promise<number>;
  listVideos(record: string): Promise<WorkoutVideo[]>;
  playVideo(record: string, name: string): Promise<void>;
  exportVideo(record: string, name: string): Promise<void>;
  deleteVideo(record: string, name: string): Promise<void>;
  discardSetRecordings(set: number): void;
  clearRecordings(): void;
  pickVideo(): Promise<string | null>;
  analyzeVideo(path: string): Promise<VideoPoses>;
  cancelVideoAnalysis(): void;
  discardPickedVideo(path: string): void;
  keepPickedVideo(path: string, record: string, review: string): Promise<void>;
  readAlbumReview(record: string): Promise<string | null>;
  addListener(event: 'onVideoProgress', listener: (event: { ratio: number }) => void): { remove(): void };
};

const native = requireNativeModule<PoseCameraNativeModule>('PoseCamera');

export function getPermissionStatus(): PermissionStatus {
  return native.getPermissionStatus();
}

// 처음 한 번 시스템 권한 창을 띄웁니다. 이미 거절한 경우에는 창 없이 false를 돌려줍니다.
export function requestPermission(): Promise<boolean> {
  return native.requestPermission();
}

// 마무리 중인 녹화가 끝날 때까지 기다렸다가 돌려줍니다.
export function getRecordings(): Promise<Recordings> {
  return native.getRecordings();
}

// 임시 영상을 기록에 딸린 영상으로 옮기고 개수를 돌려줍니다.
// origins는 세트 번호별로 그 세트 판정이 시작된 카메라 시각(초)입니다. 기록 화면에서 반복 구간을 영상 위치로 바꾸는 데 씁니다.
export function keepRecordings(record: string, origins: Record<number, number> = {}): Promise<number> {
  return native.keepRecordings(record, Object.fromEntries(Object.entries(origins).map(([set, time]) => [String(set), time])));
}

export function listVideos(record: string): Promise<WorkoutVideo[]> {
  return native.listVideos(record);
}

export function playVideo(record: string, name: string): Promise<void> {
  return native.playVideo(record, name);
}

// 사진 앱에 복사합니다. 권한이 없으면 code가 PHOTOS_DENIED인 오류입니다.
export function exportVideo(record: string, name: string): Promise<void> {
  return native.exportVideo(record, name);
}

export function deleteVideo(record: string, name: string): Promise<void> {
  return native.deleteVideo(record, name);
}

export function discardSetRecordings(set: number): void {
  native.discardSetRecordings(set);
}

export function clearRecordings(): void {
  native.clearRecordings();
}

// 시스템 영상 선택 화면을 띄웁니다. 사진 보관함 권한은 필요 없습니다. 취소하면 null입니다.
export function pickVideo(): Promise<string | null> {
  return native.pickVideo();
}

// 고른 영상의 관절을 프레임마다 뽑습니다. onProgress는 0~1 진행률입니다. 실패하면 code가 VideoErrorCode인 오류입니다.
export async function analyzeVideo(path: string, onProgress: (ratio: number) => void): Promise<VideoPoses> {
  const subscription = native.addListener('onVideoProgress', ({ ratio }) => onProgress(ratio));
  try {
    return await native.analyzeVideo(path);
  } finally {
    subscription.remove();
  }
}

export function cancelVideoAnalysis(): void {
  native.cancelVideoAnalysis();
}

// 결과 화면을 나갈 때 앨범 영상의 임시 복사본을 지웁니다.
export function discardPickedVideo(path: string): void {
  native.discardPickedVideo(path);
}

// 분석한 앨범 영상의 임시 복사본을 기록에 딸린 영상으로 옮깁니다. review는 구간 정보 JSON 문자열입니다.
// 복사본이라 사용자가 사진 앱에서 원본을 지워도 기록에서 다시 볼 수 있습니다.
export function keepPickedVideo(path: string, record: string, review: string): Promise<void> {
  return native.keepPickedVideo(path, record, review);
}

// 기록에 딸린 앨범 영상의 구간 정보입니다. 영상이 없으면 null입니다.
export function readAlbumReview(record: string): Promise<string | null> {
  return native.readAlbumReview(record);
}
