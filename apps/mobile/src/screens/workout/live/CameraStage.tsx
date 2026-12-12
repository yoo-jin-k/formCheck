// 카메라 영상과 관절 표시입니다. 카메라에서 받은 관절을 판정 프레임으로 바꿔 넘깁니다.
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { PoseCameraView } from '../../../../modules/pose-camera';
import type { PoseEvent, PoseStatusEvent } from '../../../../modules/pose-camera';
import BodyGuide from '../../../components/camera/BodyGuide';
import PoseOverlay from '../../../components/camera/PoseOverlay';
import { toSquatFrame } from '../../../pose/frame';
import type { PoseFrame } from '../../../pose/frame';

// 카메라 프레임의 크기(픽셀)와 판정에 쓰는 관절입니다.
export type StageFrame = { data: PoseFrame; width: number; height: number };

// 첫 프레임이 오기 전에 쓰는 영상 비율입니다. 카메라는 세로 720x1280으로 촬영합니다.
const defaultVideo = { width: 720, height: 1280 };

type Props = {
  // 패널과 상태 표시줄을 뺀, 영상을 보여 줄 수 있는 영역(포인트)입니다.
  area: { top: number; width: number; height: number };
  facing: 'front' | 'back';
  active: boolean;
  frame: StageFrame | null;
  showGuide: boolean;
  onFrame: (frame: StageFrame) => void;
  onStatus: (status: PoseStatusEvent) => void;
};

export default function CameraStage({ area, facing, active, frame, showGuide, onFrame, onStatus }: Props) {
  const onPose = useCallback(({ nativeEvent }: { nativeEvent: PoseEvent }) => {
    onFrame({ data: toSquatFrame(nativeEvent), width: nativeEvent.width, height: nativeEvent.height });
  }, [onFrame]);

  // 영상을 자르지 않고 영역 안에 전부 넣습니다. 머리나 발이 잘리면 촬영 위치를 맞출 수 없기 때문입니다.
  const video = frame ?? defaultVideo;
  const scale = Math.min(area.width / video.width, area.height / video.height);
  const view = { width: video.width * scale, height: video.height * scale };
  const position = { left: (area.width - view.width) / 2, top: area.top + (area.height - view.height) / 2 };

  return (
    <View style={[styles.video, view, position]}>
      <PoseCameraView
        style={StyleSheet.absoluteFill}
        facing={facing}
        active={active}
        onPose={onPose}
        onStatus={({ nativeEvent }) => onStatus(nativeEvent)}
      />
      {frame ? <PoseOverlay pose={frame.data.pose} frame={frame} view={view} dimmed={Boolean(frame.data.reason)} /> : null}
      {showGuide ? <BodyGuide /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ video: { position: 'absolute', overflow: 'hidden' } });
