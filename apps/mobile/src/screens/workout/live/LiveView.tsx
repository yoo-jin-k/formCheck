// 카메라를 켜고 운동하는 동안의 화면입니다. 단계에 따라 아래쪽 패널과 안내를 바꿉니다.
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import CameraTopBar from '../../../components/camera/CameraTopBar';
import DepthMeter from '../../../components/camera/DepthMeter';
import { measuredAngle } from '../../../pose/frame';
import { spacing } from '../../../theme';
import type { VoiceMode } from '../../../storage/settings';
import { countUnit, exerciseInfo } from '../../../workout/exerciseInfo';
import { holdGuide } from '../../../workout/holdGuide';
import { formatLoad } from '../../../workout/plan';
import { floorChecks, lyingChecks, positioningChecks } from '../../../workout/positioning';
import type { SessionSnapshot } from '../../../workout/session';
import { ascentSeconds } from '../../../workout/setSummary';
import type { SessionPhase, WorkoutPlan } from '../../../workout/types';
import type { StageFrame } from './CameraStage';
import type { CameraFailure } from './cameraFailure';
import CoachPanel from './CoachPanel';
import CountdownOverlay from './CountdownOverlay';
import HoldBanner from './HoldBanner';
import LoadingPanel from './LoadingPanel';
import PausePanel from './PausePanel';
import PositioningPanel from './PositioningPanel';

type Props = {
  plan: WorkoutPlan;
  state: SessionSnapshot;
  frame: StageFrame | null;
  voiceMode: VoiceMode;
  recording: boolean;
  cameraFailure: CameraFailure | null;
  // 패널 위에 남은 높이입니다. 카메라 영상을 이 높이에 맞춥니다.
  onStageHeight: (height: number) => void;
  onRetryCamera: () => void;
  onClose: () => void;
  onFlip: () => void;
  onVoicePress: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestartSet: () => void;
  onEndSet: () => void;
  onQuit: () => void;
  // 첫 세트를 시작하기 전에만 있습니다. 앨범 영상으로 세는 화면을 엽니다.
  onPickVideo?: () => void;
};

const phaseLabels: Partial<Record<SessionPhase, string>> = { loading: '준비 중', active: '인식 중', holding: '보류', paused: '일시정지' };

export default function LiveView(props: Props) {
  const { plan, state, frame, voiceMode } = props;
  const { phase, coach } = state;
  const label = phaseLabels[phase] ?? formatLoad(plan.loadKg);
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <SafeAreaView
        edges={['top']}
        style={styles.top}
        pointerEvents="box-none"
        onLayout={({ nativeEvent }) => props.onStageHeight(nativeEvent.layout.height)}
      >
        <CameraTopBar
          labels={phase === 'loading' ? [label] : [label, `${state.setNumber} / ${plan.targetSets}세트`]}
          recording={props.recording}
          voiceMode={voiceMode}
          onClose={props.onClose}
          onFlip={props.onFlip}
          onVoicePress={props.onVoicePress}
        />
        {phase === 'holding' ? <HoldBanner {...holdGuide(frame?.data.reason, state.longHold, exerciseInfo[plan.exercise].cameraSetup)} /> : null}
        {/* 보류 중에는 깊이가 멈춘 값이고 안내와 겹치므로 숨깁니다. */}
        {phase === 'active' && coach && !coach.countOnly ? (
          <View style={styles.meter}><DepthMeter depth={coach.currentDepth} target={coach.targetDepth} /></View>
        ) : null}
      </SafeAreaView>
      <LivePanel {...props} />
      {phase === 'countdown' ? <CountdownOverlay seconds={state.countdownLeft} onCancel={props.onPause} /> : null}
    </View>
  );
}

function LivePanel({ plan, state, frame, cameraFailure, onRetryCamera, onPause, onResume, onRestartSet, onEndSet, onQuit, onPickVideo }: Props) {
  const { phase, coach, lastRepetition } = state;
  if (cameraFailure || phase === 'loading') return <LoadingPanel failure={cameraFailure} onRetry={onRetryCamera} onPickVideo={onPickVideo} />;
  if (phase === 'positioning') {
    const data = frame?.data ?? null;
    const { cameraSetup: setup, startPose } = exerciseInfo[plan.exercise];
    const checks = setup === 'lying' ? lyingChecks(data)
      : setup === 'floor' && startPose ? floorChecks(data, startPose)
        : positioningChecks(data, frame ? frame.width / frame.height : 1, setup === 'front');
    return <PositioningPanel setup={setup} checks={checks} />;
  }
  if (phase === 'paused') {
    return <PausePanel count={coach?.count ?? 0} unit={countUnit(plan.exercise)} onResume={onResume} onRestart={onRestartSet} onFinishSet={onEndSet} onQuit={onQuit} />;
  }
  if (phase !== 'active' && phase !== 'holding') return null;
  const holding = phase === 'holding';
  const torsoLean = frame?.data.position?.torsoLean;
  return (
    <CoachPanel
      plan={plan}
      count={coach?.count ?? 0}
      cue={holding ? '측정을 잠시 멈췄어요' : coach?.cue ?? '운동을 시작하세요.'}
      warning={!holding && Boolean(coach?.warning)}
      holding={holding}
      angle={holding ? null : measuredAngle(frame?.data)}
      torsoLean={holding || typeof torsoLean !== 'number' ? null : torsoLean}
      ascent={lastRepetition && ascentSeconds(lastRepetition)}
      onPause={onPause}
      onFinish={onEndSet}
    />
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill },
  top: { flex: 1, gap: spacing.sm },
  meter: { flex: 1, alignSelf: 'flex-end', marginRight: spacing.md, marginBottom: spacing.sm },
});
