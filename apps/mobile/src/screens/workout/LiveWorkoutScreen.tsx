// 운동 화면의 뼈대입니다. 진행 상태에 따라 카메라, 휴식, 완료 화면 중 하나를 보여 주고 나가기와 저장을 처리합니다.
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { voiceModes } from '@formcheck/core/voice-cues.js';

import type { RootScreenProps } from '../../navigation/types';
import { loadVoiceMode, saveVoiceMode } from '../../storage/settings';
import type { VoiceMode } from '../../storage/settings';
import { saveRecord } from '../../storage/workouts';
import { colors } from '../../theme';
import { stopSpeaking } from '../../workout/speech';
import { useWorkoutSession } from '../../workout/useWorkoutSession';
import CameraStage from './live/CameraStage';
import type { StageFrame } from './live/CameraStage';
import LiveView from './live/LiveView';
import ManualCountSheet from './live/ManualCountSheet';
import { useCameraStatus } from './live/useCameraStatus';
import RestView from './rest/RestView';
import SummaryView from './summary/SummaryView';

export default function LiveWorkoutScreen({ navigation, route }: RootScreenProps<'LiveWorkout'>) {
  // 운동 중 화면이 꺼지면 카메라도 멈추므로 이 화면에 있는 동안 화면 꺼짐을 막습니다.
  useKeepAwake();
  const { plan } = route.params;
  const [voiceMode, setVoiceMode] = useState(loadVoiceMode);
  const session = useWorkoutSession(plan, voiceMode);
  const { state, pushFrame, cameraReady } = session;
  const [startedAt] = useState(() => new Date());
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [frame, setFrame] = useState<StageFrame | null>(null);
  const [foreground, setForeground] = useState(true);
  const camera = useCameraStatus({ phase: state.phase, hasFrame: frame !== null, active: foreground, onReady: cameraReady });
  // 패널 높이는 단계와 글자 크기에 따라 달라지므로, 화면에 그려진 뒤 남은 높이를 받아 카메라 영역을 정합니다.
  const window = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [stageHeight, setStageHeight] = useState(window.height);
  const stage = { top, width: window.width, height: Math.max(0, stageHeight - top) };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => subscription.remove();
  }, []);

  const onFrame = useCallback((next: StageFrame) => {
    setFrame(next);
    pushFrame(next.data);
  }, [pushFrame]);

  function retryCamera() {
    setFrame(null);
    camera.retry();
  }

  function cycleVoice() {
    const next = voiceModes[(voiceModes.indexOf(voiceMode) + 1) % voiceModes.length] as VoiceMode;
    setVoiceMode(next);
    saveVoiceMode(next);
    if (next === 'off') stopSpeaking();
  }

  const leave = () => navigation.popToTop();

  function confirmQuit() {
    // 완료 화면에는 저장 버튼이 이미 있으므로, 운동 도중에만 지금까지 센 기록을 남길 길을 함께 보여 줍니다.
    const canKeep = state.hasProgress && state.phase !== 'finished';
    Alert.alert('운동을 그만둘까요?', canKeep ? '지금까지 센 기록은 저장할 수 있어요.' : '이번 운동은 저장하지 않아요.', [
      ...(canKeep ? [{ text: '여기까지 하고 결과 보기', onPress: session.finish }] : []),
      { text: '저장하지 않고 그만두기', style: 'destructive', onPress: leave },
      { text: '계속하기', style: 'cancel' },
    ]);
  }

  // 아직 세지 않은 단계에서는 잃을 기록이 없으므로 바로 나가고, 운동 중에는 먼저 멈춥니다.
  function close() {
    if (state.phase === 'paused' || state.phase === 'loading' || state.phase === 'positioning') {
      if (state.hasProgress) confirmQuit();
      else leave();
      return;
    }
    session.pause();
  }

  function save() {
    try {
      saveRecord(plan, state.results);
      navigation.popTo('Tabs', { screen: 'Records' });
    } catch {
      Alert.alert('저장하지 못했어요', '휴대폰의 남은 저장 공간을 확인하고 다시 시도해 주세요.');
    }
  }

  const finished = state.phase === 'finished';
  const resting = state.phase === 'resting';
  return (
    <View style={styles.screen}>
      <StatusBar style={finished || resting ? 'dark' : 'light'} />
      {/* 휴식 중에도 카메라를 켜 두어 다음 세트를 바로 시작합니다. 운동을 마치거나 멈추면 끕니다. */}
      {finished ? null : (
        <CameraStage
          key={camera.attempt}
          area={stage}
          showGuide={state.phase === 'positioning' && !camera.failure}
          facing={facing}
          active={foreground && state.phase !== 'paused'}
          frame={frame}
          onFrame={onFrame}
          onStatus={camera.onStatus}
        />
      )}
      {finished ? (
        <SummaryView plan={plan} results={state.results} startedAt={startedAt} onSave={save} onDiscard={confirmQuit} />
      ) : resting ? (
        <RestView
          plan={plan}
          state={state}
          onClose={confirmQuit}
          onAdjust={session.adjustRest}
          onSkip={session.skipRest}
        />
      ) : (
        <LiveView
          plan={plan}
          state={state}
          frame={frame}
          voiceMode={voiceMode}
          cameraFailure={camera.failure}
          onStageHeight={setStageHeight}
          onRetryCamera={retryCamera}
          onClose={close}
          onFlip={() => setFacing(current => (current === 'front' ? 'back' : 'front'))}
          onVoicePress={cycleVoice}
          onPause={session.pause}
          onResume={session.resume}
          onRestartSet={session.restartSet}
          onEndSet={session.endSet}
          onQuit={confirmQuit}
        />
      )}
      {state.needsManualCount ? <ManualCountSheet initialCount={plan.targetReps} onSubmit={session.submitManualCount} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.camera } });
