// 사전 시험 화면입니다. 휴대폰 카메라로 관절을 잡는지, 얼마나 빠른지, 웹과 같은 판정 코드로 스쿼트를 세는지 확인합니다.
import { useNavigation } from '@react-navigation/native';
import { useKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { createLiveCoach } from '@formcheck/core/live-coach.js';
import { holdReasonGuide } from '@formcheck/core/hold-reasons.js';
import { createVoiceCues, voiceModes } from '@formcheck/core/voice-cues.js';

import { getPermissionStatus, PoseCameraView, requestPermission } from '../../modules/pose-camera';
import type { PermissionStatus, PoseEvent, PoseStatusEvent } from '../../modules/pose-camera';
import PoseOverlay from '../components/camera/PoseOverlay';
import { Icon } from '../components/ui';
import { createFrameReader, measuredAngle } from '../pose/frame';
import type { PoseFrame } from '../pose/frame';

type CoachState = { phase: string; count: number; cue?: string; warning: boolean };
type Speed = { fps: number; inferenceMs: number };
type VoiceMode = 'off' | 'count' | 'full';

const voiceLabels: Record<VoiceMode, string> = { off: '음성 끔', count: '횟수만', full: '음성 전체' };

// 웹과 같은 음성 문장 선택 규칙(voice-cues.js)을 쓰고, 읽기만 기기 음성으로 합니다.
// 무음 모드에서도 들리도록 앱 오디오 설정과 분리된 음성 세션을 씁니다.
function speak(text: string) {
  Speech.speak(text, { language: 'ko-KR', rate: 1.05, useApplicationAudioSession: false });
}

const statusLabels: Record<PoseStatusEvent['state'], string> = {
  loadingModel: '준비 중',
  ready: '인식 중',
  error: '오류',
};

// 1초 동안 받은 결과 수로 인식 속도(fps)를 계산합니다. 화면 갱신을 줄이려고 1초마다 한 번만 바꿉니다.
function useSpeedMeter() {
  const [speed, setSpeed] = useState<Speed>({ fps: 0, inferenceMs: 0 });
  const window = useRef({ start: 0, frames: 0, inference: 0 });
  const record = useCallback((time: number, inferenceMs = 0) => {
    const current = window.current;
    if (!current.start) current.start = time;
    current.frames += 1;
    current.inference += inferenceMs;
    if (time - current.start >= 1) {
      setSpeed({ fps: current.frames / (time - current.start), inferenceMs: current.inference / current.frames });
      window.current = { start: time, frames: 0, inference: 0 };
    }
  }, []);
  return { speed, record };
}

export default function PoseCheckScreen() {
  // 운동 중에는 화면이 꺼지면 카메라도 멈추므로 이 화면에 있는 동안 화면 꺼짐을 막습니다.
  useKeepAwake();
  const navigation = useNavigation();
  const [permission, setPermission] = useState<PermissionStatus>(getPermissionStatus);
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [foreground, setForeground] = useState(true);
  const [status, setStatus] = useState<PoseStatusEvent>({ state: 'loadingModel' });
  const [view, setView] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState<{ data: PoseFrame; width: number; height: number } | null>(null);
  const [coachState, setCoachState] = useState<CoachState | null>(null);
  const coach = useRef(createLiveCoach());
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('full');
  const voiceModeRef = useRef<VoiceMode>('full');
  const createCues = () => createVoiceCues({ getMode: () => voiceModeRef.current, targetReps: undefined });
  const cues = useRef(createCues());
  const reader = useRef(createFrameReader('squat'));
  const { speed, record } = useSpeedMeter();

  // 앱이 백그라운드로 가면 카메라를 끄고, 돌아오면 다시 켭니다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  const ask = useCallback(async () => {
    const granted = await requestPermission();
    setPermission(granted ? 'granted' : 'denied');
  }, []);

  const onPose = useCallback(({ nativeEvent }: { nativeEvent: PoseEvent }) => {
    record(nativeEvent.timestamp, nativeEvent.inferenceMs);
    const data = reader.current.read(nativeEvent);
    setFrame({ data, width: nativeEvent.width, height: nativeEvent.height });
    const state = coach.current.push(data);
    setCoachState(state);
    const line = cues.current.next(state, nativeEvent.timestamp);
    if (line) speak(line);
  }, [record]);

  // 음성 방식을 끄기, 횟수만, 전체 순서로 바꿉니다. 끄면 읽던 문장도 바로 멈춥니다.
  const cycleVoice = useCallback(() => {
    const next = voiceModes[(voiceModes.indexOf(voiceModeRef.current) + 1) % voiceModes.length] as VoiceMode;
    voiceModeRef.current = next;
    setVoiceMode(next);
    if (next === 'off') Speech.stop();
  }, []);

  // 화면을 떠나면 남은 음성을 멈춥니다.
  useEffect(() => () => { Speech.stop(); }, []);

  // 카메라 방향을 바꾸면 기준 자세가 달라지므로 반복 판정을 처음부터 다시 시작합니다.
  const reset = useCallback(() => {
    coach.current = createLiveCoach();
    reader.current.reset();
    cues.current = createCues();
    Speech.stop();
    setCoachState(null);
  }, []);

  const flip = useCallback(() => {
    setFacing(current => (current === 'front' ? 'back' : 'front'));
    reset();
  }, [reset]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setView({ width, height });
  };

  if (permission !== 'granted') {
    return (
      <SafeAreaView style={styles.permission}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" style={styles.permissionClose} onPress={navigation.goBack}>
          <Icon name="close" />
        </Pressable>
        <View style={styles.permissionBody}>
          <Text style={styles.title}>카메라 권한이 필요합니다</Text>
          <Text style={styles.body}>
            관절을 인식하려면 카메라가 필요합니다. 영상은 이 휴대폰 안에서만 처리하고 서버로 보내지 않습니다.
          </Text>
          <Pressable
            accessibilityRole="button"
            style={styles.primaryButton}
            onPress={permission === 'denied' ? () => Linking.openSettings() : ask}
          >
            <Text style={styles.primaryLabel}>{permission === 'denied' ? '설정에서 권한 허용하기' : '카메라 허용하기'}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const position = frame?.data.position;
  const torsoLean = typeof position?.torsoLean === 'number' ? position.torsoLean : null;
  const held = Boolean(frame?.data.reason);
  const angle = measuredAngle(frame?.data);

  return (
    <View style={styles.screen} onLayout={onLayout}>
      <StatusBar style="light" />
      <PoseCameraView
        style={StyleSheet.absoluteFill}
        facing={facing}
        active={foreground}
        onPose={onPose}
        onStatus={({ nativeEvent }) => setStatus(nativeEvent)}
      />
      {frame ? <PoseOverlay pose={frame.data.pose} frame={frame} view={view} dimmed={held} /> : null}

      <SafeAreaView style={styles.chrome} edges={['top', 'bottom']} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" accessibilityLabel="운동 화면 닫기" style={styles.closeButton} onPress={navigation.goBack}>
            <Icon name="close" color="inverse" />
          </Pressable>
          <View style={[styles.chip, status.state === 'error' && styles.chipError]}>
            <View style={[styles.dot, status.state === 'ready' && styles.dotReady]} />
            <Text style={styles.chipLabel}>{statusLabels[status.state]}</Text>
          </View>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`음성 안내 방식: ${voiceLabels[voiceMode]}. 눌러서 바꾸기`} style={styles.iconButton} onPress={cycleVoice}>
              <Text style={styles.iconLabel}>{voiceLabels[voiceMode]}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="카메라 방향 바꾸기" style={styles.iconButton} onPress={flip}>
              <Text style={styles.iconLabel}>{facing === 'front' ? '후면' : '전면'}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.sheet}>
          {status.message ? <Text style={styles.error}>{status.message}</Text> : null}
          <View style={styles.countRow}>
            <View>
              <Text style={styles.caption}>완료 반복</Text>
              <Text style={styles.count} accessibilityLiveRegion="polite">{coachState?.count ?? 0}회</Text>
            </View>
            <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={reset}>
              <Text style={styles.secondaryLabel}>다시 세기</Text>
            </Pressable>
          </View>
          <Text style={[styles.cue, coachState?.warning && styles.cueWarning]}>
            {holdReasonGuide(frame?.data.reason)?.title ?? coachState?.cue ?? '측면에서 머리부터 발끝까지 보이게 서 주세요.'}
          </Text>
          <View style={styles.metrics}>
            <Metric label="무릎 각도" value={angle !== null ? `${Math.round(angle)}°` : '-'} />
            <Metric label="상체 기울기" value={torsoLean != null ? `${Math.round(torsoLean)}°` : '-'} />
            <Metric label="인식 속도" value={speed.fps ? `${speed.fps.toFixed(0)}fps` : '-'} />
            <Metric label="처리 시간" value={speed.inferenceMs ? `${speed.inferenceMs.toFixed(0)}ms` : '-'} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.caption}>{label}</Text>
    </View>
  );
}

// 웹과 같은 흑백 톤을 쓰고, 카메라 위 요소는 반투명 배경으로 영상이 가려지는 범위를 줄입니다.
const ink = '#151515';
const muted = '#595959';
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  chrome: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 12,
    borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.55)',
  },
  chipError: { backgroundColor: 'rgba(164,28,38,0.85)' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#9a9a9a' },
  dotReady: { backgroundColor: '#3ad07a' },
  chipLabel: { color: '#fff', fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, marginLeft: 'auto' },
  closeButton: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)',
  },
  iconButton: {
    minWidth: 56, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 14,
  },
  iconLabel: { color: '#fff', fontSize: 14, fontWeight: '600' },
  sheet: { margin: 12, padding: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.96)', gap: 10 },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  count: { color: ink, fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  caption: { color: muted, fontSize: 13 },
  cue: { color: ink, fontSize: 16, fontWeight: '600', borderLeftWidth: 3, borderLeftColor: '#dedede', paddingLeft: 10 },
  // 깊이 차이는 오류가 아니라 참고 안내이므로 빨간색 대신 주의 색으로 약하게 보여 줍니다.
  cueWarning: { color: '#6b4700', borderLeftColor: '#c98a00' },
  error: { color: '#8b1722', fontSize: 14 },
  metrics: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e6e6e6', paddingTop: 10 },
  metric: { flex: 1, alignItems: 'center', gap: 2 },
  metricValue: { color: ink, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  secondaryButton: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#dedede',
    alignItems: 'center', justifyContent: 'center',
  },
  secondaryLabel: { color: ink, fontSize: 15, fontWeight: '600' },
  permission: { flex: 1, backgroundColor: '#f4f4f4' },
  permissionClose: { width: 44, height: 44, marginLeft: 12, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  permissionBody: { flex: 1, justifyContent: 'center', padding: 24, gap: 14 },
  title: { color: ink, fontSize: 24, fontWeight: '800' },
  body: { color: muted, fontSize: 16, lineHeight: 24 },
  primaryButton: { minHeight: 52, borderRadius: 14, backgroundColor: ink, alignItems: 'center', justifyContent: 'center' },
  primaryLabel: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
