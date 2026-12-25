// 카메라 영상과 관절 표시입니다. 카메라에서 받은 관절을 판정 프레임으로 바꿔 넘깁니다.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PoseCameraView } from '../../../../modules/pose-camera';
import type { PoseEvent, PoseStatusEvent, RecordingOverlay } from '../../../../modules/pose-camera';
import BodyGuide from '../../../components/camera/BodyGuide';
import PoseOverlay from '../../../components/camera/PoseOverlay';
import { fitVideo } from '../../../pose/cameraFit';
import { createFrameReader } from '../../../pose/frame';
import type { PoseFrame } from '../../../pose/frame';
import type { ExerciseKey } from '../../../workout/types';

// 카메라 프레임의 크기(픽셀)와 판정에 쓰는 관절입니다.
export type StageFrame = { data: PoseFrame; width: number; height: number };

// 첫 프레임이 오기 전에 쓰는 영상 비율입니다. 카메라는 세로 720x1280으로 촬영합니다.
const defaultVideo = { width: 720, height: 1280 };

type Props = {
  exercise: ExerciseKey;
  // 패널과 상태 표시줄을 뺀, 영상을 보여 줄 수 있는 영역(포인트)입니다.
  area: { top: number; width: number; height: number };
  facing: 'front' | 'back';
  active: boolean;
  frame: StageFrame | null;
  showGuide: boolean;
  // 세트를 시작하기 전이면 true입니다. 이때는 가장 크게 보이는 사람을 계속 다시 고릅니다.
  searching: boolean;
  // 녹화할 세트 번호입니다. 0이면 녹화하지 않습니다.
  recordingSet: number;
  overlay: RecordingOverlay | null;
  onFrame: (frame: StageFrame) => void;
  onStatus: (status: PoseStatusEvent) => void;
};

export default function CameraStage({ exercise, area, facing, active, frame, showGuide, searching, recordingSet, overlay, onFrame, onStatus }: Props) {
  const [reader] = useState(() => createFrameReader(exercise));
  // 앞뒤 카메라를 바꾸면 화면 속 위치가 이어지지 않으므로 운동하는 사람을 다시 찾습니다.
  useEffect(() => reader.reset(), [reader, facing]);

  const onPose = useCallback(({ nativeEvent }: { nativeEvent: PoseEvent }) => {
    onFrame({ data: reader.read(nativeEvent, searching), width: nativeEvent.width, height: nativeEvent.height });
  }, [onFrame, reader, searching]);

  const video = frame ?? defaultVideo;
  const { view, position } = fitVideo(video, area);

  return (
    <View style={[styles.video, view, position]}>
      <PoseCameraView
        style={StyleSheet.absoluteFill}
        facing={facing}
        active={active}
        recordingSet={recordingSet}
        recordingOverlay={overlay}
        onPose={onPose}
        onStatus={({ nativeEvent }) => onStatus(nativeEvent)}
      />
      {frame ? <PoseOverlay pose={frame.data.pose} frame={frame} view={view} dimmed={Boolean(frame.data.reason)} /> : null}
      {showGuide ? <BodyGuide /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ video: { position: 'absolute', overflow: 'hidden' } });
