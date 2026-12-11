import { requireNativeView } from 'expo';

import type { PoseCameraViewProps } from './PoseCamera.types';

const NativeView = requireNativeView<PoseCameraViewProps>('PoseCamera');

// 카메라 미리보기 위에 다른 화면 요소를 겹칠 수 있도록 일반 View처럼 씁니다.
export default function PoseCameraView(props: PoseCameraViewProps) {
  return <NativeView {...props} />;
}
