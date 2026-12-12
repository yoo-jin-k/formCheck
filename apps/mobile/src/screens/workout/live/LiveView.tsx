// 카메라를 켜고 운동하는 동안의 화면입니다. 단계에 따라 아래쪽 패널과 안내를 바꿉니다.
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import CameraTopBar from '../../../components/camera/CameraTopBar';
import DepthMeter from '../../../components/camera/DepthMeter';
import { spacing } from '../../../theme';
import type { VoiceMode } from '../../../storage/settings';
import { holdGuide } from '../../../workout/holdGuide';
import { formatLoad } from '../../../workout/plan';
import { positioningChecks } from '../../../workout/positioning';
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
          voiceMode={voiceMode}
          onClose={props.onClose}
          onFlip={props.onFlip}
          onVoicePress={props.onVoicePress}
        />
        {phase === 'holding' ? <HoldBanner {...holdGuide(frame?.data.reason, state.longHold)} /> : null}
        {/* 보류 중에는 깊이가 멈춘 값이고 안내와 겹치므로 숨깁니다. */}
        {phase === 'active' && coach ? (
          <View style={styles.meter}><DepthMeter depth={coach.currentDepth} target={coach.targetDepth} /></View>
        ) : null}
      </SafeAreaView>
      <LivePanel {...props} />
      {phase === 'countdown' ? <CountdownOverlay seconds={state.countdownLeft} onCancel={props.onPause} /> : null}
    </View>
  );
}

function LivePanel({ plan, state, frame, cameraFailure, onRetryCamera, onPause, onResume, onRestartSet, onEndSet, onQuit }: Props) {
  const { phase, coach, lastRepetition } = state;
  if (cameraFailure || phase === 'loading') return <LoadingPanel failure={cameraFailure} onRetry={onRetryCamera} />;
  if (phase === 'positioning') {
    return <PositioningPanel checks={positioningChecks(frame?.data ?? null, frame ? frame.width / frame.height : 1)} />;
  }
  if (phase === 'paused') {
    return <PausePanel count={coach?.count ?? 0} onResume={onResume} onRestart={onRestartSet} onFinishSet={onEndSet} onQuit={onQuit} />;
  }
  if (phase !== 'active' && phase !== 'holding') return null;
  const holding = phase === 'holding';
  const torsoLean = frame?.data.position?.torsoLean;
  return (
    <CoachPanel
      plan={plan}
      count={coach?.count ?? 0}
      cue={holding ? '측정을 잠시 멈췄어요' : coach?.cue ?? '스쿼트를 시작하세요.'}
      warning={!holding && Boolean(coach?.warning)}
      holding={holding}
      kneeAngle={holding ? null : frame?.data.angle ?? null}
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
