// 운동 화면의 뼈대입니다. 진행 상태에 따라 카메라, 휴식, 완료 화면 중 하나를 보여 주고 나가기와 저장을 처리합니다.
import { useIsFocused } from '@react-navigation/native';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { voiceModes } from '@formcheck/core/voice-cues.js';

import { clearRecordings, discardSetRecordings } from '../../../modules/pose-camera';
import { useUser } from '../../auth/api';
import type { RootScreenProps } from '../../navigation/types';
import { loadVideoChoice, loadVoiceMode, saveVoiceMode } from '../../storage/settings';
import type { VoiceMode } from '../../storage/settings';
import { saveRecord } from '../../storage/workouts';
import { colors } from '../../theme';
import { recordingOverlay } from '../../pose/recordingOverlay';
import { countUnit } from '../../workout/exerciseInfo';
import { recordingSet } from '../../workout/recording';
import { stopSpeaking } from '../../workout/speech';
import { useWorkoutSession } from '../../workout/useWorkoutSession';
import CameraStage from './live/CameraStage';
import type { StageFrame } from './live/CameraStage';
import LiveView from './live/LiveView';
import ManualCountSheet from './live/ManualCountSheet';
import { useCameraStatus } from './live/useCameraStatus';
import RestView from './rest/RestView';
import SummaryView from './summary/SummaryView';
import { useRecordings } from './summary/useRecordings';

export default function LiveWorkoutScreen({ navigation, route }: RootScreenProps<'LiveWorkout'>) {
  // 운동 중 화면이 꺼지면 카메라도 멈추므로 이 화면에 있는 동안 화면 꺼짐을 막습니다.
  useKeepAwake();
  const { plan, keepOnPhone } = route.params;
  const user = useUser();
  const focused = useIsFocused();
  const [voiceMode, setVoiceMode] = useState(loadVoiceMode);
  const session = useWorkoutSession(plan, voiceMode);
  const { state, pushFrame, cameraReady } = session;
  const [startedAt] = useState(() => new Date());
  const [recordVideo] = useState(() => loadVideoChoice() === true);
  // 영상 저장에 실패해 다시 누르더라도 같은 운동이 두 번 기록되지 않게 저장한 기록 번호를 기억합니다.
  const savedId = useRef<string | null>(null);
  // 로그인하러 간 동안 어떤 저장을 하려 했는지 기억했다가, 돌아오면 이어서 저장합니다.
  const waitingSave = useRef<(() => void) | null>(null);
  const recordedSet = recordingSet(recordVideo, state.phase, state.setNumber);
  const { recordings, saving, keepVideos } = useRecordings(state.phase === 'finished');
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [frame, setFrame] = useState<StageFrame | null>(null);
  const [foreground, setForeground] = useState(true);
  // 휴식하거나 멈춘 동안에는 발열을 줄이려고 카메라를 끕니다. 인식 모델은 남겨 두어 다음 세트에서 바로 이어 씁니다.
  // 앨범 영상 화면이나 로그인 화면이 위에 열린 동안에도 끕니다.
  const cameraOn = focused && foreground && state.phase !== 'resting' && state.phase !== 'paused' && state.phase !== 'finished';
  const cameraOnRef = useRef(cameraOn);
  const camera = useCameraStatus({ phase: state.phase, hasFrame: frame !== null, active: foreground && focused, onReady: cameraReady });
  // 패널 높이는 단계와 글자 크기에 따라 달라지므로, 화면에 그려진 뒤 남은 높이를 받아 카메라 영역을 정합니다.
  const window = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [stageHeight, setStageHeight] = useState(window.height);
  const stage = { top, width: window.width, height: Math.max(0, stageHeight - top) };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => subscription.remove();
  }, []);

  // 저장하지 않은 영상은 이 화면을 나갈 때 지웁니다. 기록에 저장한 영상에는 영향이 없습니다.
  useEffect(() => {
    clearRecordings();
    return clearRecordings;
  }, []);

  // 카메라를 끄면 마지막 프레임도 지웁니다. 남겨 두면 다시 켜지지 않아도 화면이 나온 것으로 보여 실패 안내가 뜨지 않습니다.
  useEffect(() => {
    cameraOnRef.current = cameraOn;
    if (!cameraOn) setFrame(null);
  }, [cameraOn]);

  const onFrame = useCallback((next: StageFrame) => {
    // 끄기 직전에 분석하던 프레임이 늦게 도착하면 버립니다.
    if (!cameraOnRef.current) return;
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

  // 다시 세는 세트는 앞서 찍은 영상도 쓸모가 없으므로 함께 지웁니다.
  function restartSet() {
    discardSetRecordings(state.setNumber);
    session.restartSet();
  }

  const showRecords = () => navigation.popTo('Tabs', { screen: 'Records' });

  // 기록을 저장하고 번호를 돌려줍니다. 실패하면 이유를 알리고 null을 돌려줍니다.
  function storeRecord(): string | null {
    try {
      savedId.current ??= saveRecord(plan, state.results).id;
      return savedId.current;
    } catch {
      Alert.alert('저장하지 못했어요', '휴대폰의 남은 저장 공간을 확인하고 다시 시도해 주세요.');
      return null;
    }
  }

  // 기록은 로그인해야 저장합니다. 로그인 화면에서 돌아오면 아래 효과가 이어서 저장합니다.
  function requireLogin(run: () => void) {
    if (user || keepOnPhone || savedId.current) return run();
    waitingSave.current = run;
    navigation.navigate('Login', { workout: { plan } });
  }

  useEffect(() => {
    const run = waitingSave.current;
    if (!focused || !run || !(user || keepOnPhone)) return;
    waitingSave.current = null;
    run();
  }, [focused, user, keepOnPhone]);

  function save() {
    if (storeRecord()) showRecords();
  }

  // 영상은 기록 번호로 묶으므로 기록을 먼저 저장합니다.
  async function saveAll() {
    const id = storeRecord();
    if (!id) return;
    if (await keepVideos(id, state.origins)) return showRecords();
    Alert.alert('영상을 저장하지 못했어요', '기록은 저장했어요. 휴대폰의 남은 저장 공간을 확인해 주세요.', [
      { text: '영상 없이 마치기', onPress: showRecords },
      { text: '다시 시도', onPress: saveAll },
    ]);
  }

  const finished = state.phase === 'finished';
  const resting = state.phase === 'resting';
  return (
    <View style={styles.screen}>
      <StatusBar style={finished || resting ? 'dark' : 'light'} />
      {finished ? null : (
        <CameraStage
          key={camera.attempt}
          exercise={plan.exercise}
          area={stage}
          showGuide={state.phase === 'positioning' && !camera.failure}
          searching={state.phase === 'positioning' || state.phase === 'countdown'}
          facing={facing}
          active={cameraOn}
          recordingSet={recordedSet}
          overlay={recordedSet && frame ? recordingOverlay(frame.data, state.coach?.count ?? 0, plan.targetReps, countUnit(plan.exercise)) : null}
          frame={frame}
          onFrame={onFrame}
          onStatus={camera.onStatus}
        />
      )}
      {finished ? (
        <SummaryView
          plan={plan}
          results={state.results}
          startedAt={startedAt}
          recordings={recordings}
          saving={saving}
          needsLogin={!user && !savedId.current}
          onSaveAll={() => requireLogin(saveAll)}
          onSaveRecord={() => requireLogin(save)}
          onDiscard={savedId.current ? showRecords : confirmQuit}
        />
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
          recording={recordedSet > 0}
          cameraFailure={camera.failure}
          onStageHeight={setStageHeight}
          onRetryCamera={retryCamera}
          onClose={close}
          onFlip={() => setFacing(current => (current === 'front' ? 'back' : 'front'))}
          onVoicePress={cycleVoice}
          onPause={session.pause}
          onResume={session.resume}
          onRestartSet={restartSet}
          onEndSet={session.endSet}
          onQuit={confirmQuit}
          onPickVideo={state.setNumber === 1 && !state.hasProgress ? () => navigation.navigate('VideoAnalysis', { plan }) : undefined}
        />
      )}
      {state.needsManualCount ? <ManualCountSheet exercise={plan.exercise} initialCount={plan.targetReps} onSubmit={session.submitManualCount} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.camera } });
