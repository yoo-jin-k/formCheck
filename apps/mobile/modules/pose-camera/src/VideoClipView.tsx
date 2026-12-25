import { requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';

// path는 analyzeVideo에 넘긴 임시 복사본 경로입니다. start, end는 영상 시작부터의 초이고, end가 start 이하이면 전체를 반복합니다.
export type VideoClipViewProps = ViewProps & { path: string; start: number; end: number; playing: boolean };

const NativeView = requireNativeView<VideoClipViewProps>('PoseCamera', 'VideoClipView');

// 앨범 영상의 한 구간을 소리 없이 반복 재생합니다.
export default function VideoClipView(props: VideoClipViewProps) {
  return <NativeView {...props} />;
}
