import { requireNativeModule } from 'expo';

import type { PermissionStatus } from './PoseCamera.types';

type PoseCameraNativeModule = {
  getPermissionStatus(): PermissionStatus;
  requestPermission(): Promise<boolean>;
};

const native = requireNativeModule<PoseCameraNativeModule>('PoseCamera');

export function getPermissionStatus(): PermissionStatus {
  return native.getPermissionStatus();
}

// 처음 한 번 시스템 권한 창을 띄웁니다. 이미 거절한 경우에는 창 없이 false를 돌려줍니다.
export function requestPermission(): Promise<boolean> {
  return native.requestPermission();
}
