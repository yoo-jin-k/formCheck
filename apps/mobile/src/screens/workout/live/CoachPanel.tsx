// 운동 중 아래쪽 패널입니다. 멀리서 보는 반복 수를 가장 크게, 자세 안내를 그다음으로 보여 줍니다.
import { Pressable, StyleSheet, View } from 'react-native';

import { BottomPanel } from '../../../components/layout';
import { AppText, Button, Icon, StatRow } from '../../../components/ui';
import { colors, maxTextScale, radius, spacing, typography, useResponsive } from '../../../theme';
import { exerciseName, formatLoad } from '../../../workout/plan';
import type { WorkoutPlan } from '../../../workout/types';

type Props = {
  plan: WorkoutPlan;
  count: number;
  cue: string;
  warning: boolean;
  // 판정이 멈춘 동안에는 값이 지금 상태가 아님을 알 수 있게 흐리게 보여 줍니다.
  holding: boolean;
  kneeAngle: number | null;
  torsoLean: number | null;
  ascent: number | null;
  onPause: () => void;
  onFinish: () => void;
};

const textScale = maxTextScale.panel;
const cueLines = 2;

const degrees = (value: number | null) => (value === null ? '-' : `${Math.round(value)}°`);

export default function CoachPanel({ plan, count, cue, warning, holding, kneeAngle, torsoLean, ascent, onPause, onFinish }: Props) {
  const { fontScale, shortScreen } = useResponsive();
  // 안내가 한 줄에서 두 줄로 바뀔 때마다 카메라 영상 크기가 흔들리지 않도록 두 줄 높이를 항상 비워 둡니다.
  const cueHeight = cueLines * (typography.bodyBold.lineHeight ?? 0) * Math.min(fontScale, textScale) + spacing.xs * 2;
  return (
    <BottomPanel>
      <View style={styles.summary}>
        <View>
          <AppText variant="caption" color="textSecondary" maxFontSizeMultiplier={textScale}>완료 반복</AppText>
          <View style={styles.count} accessible accessibilityLabel={`목표 ${plan.targetReps}회 중 ${count}회`}>
            <AppText variant="count" color={holding ? 'textTertiary' : 'text'} maxFontSizeMultiplier={textScale} style={styles.number}>
              {count}
            </AppText>
            <AppText variant="titleM" color="textTertiary" maxFontSizeMultiplier={textScale}>/ {plan.targetReps}회</AppText>
          </View>
        </View>
        <View style={styles.load}>
          <AppText variant="caption" color="textSecondary" maxFontSizeMultiplier={textScale}>{exerciseName(plan.loadKg)}</AppText>
          <AppText variant="titleM" maxFontSizeMultiplier={textScale}>{formatLoad(plan.loadKg)}</AppText>
        </View>
      </View>
      <View style={[styles.cue, { minHeight: cueHeight }, warning && styles.warning]}>
        <Icon name={warning || holding ? 'alert' : 'info'} size={20} color={warning ? 'warnText' : 'text'} />
        <AppText variant="bodyBold" color={warning ? 'warnText' : 'text'} maxFontSizeMultiplier={textScale} style={styles.cueText}>
          {cue}
        </AppText>
      </View>
      {/* 짧은 화면에서는 몸이 보이는 영역을 먼저 확보합니다. 이 값들은 휴식 화면에서 다시 볼 수 있습니다. */}
      {shortScreen ? null : (
        <StatRow items={[
          { label: '무릎 각도', value: degrees(kneeAngle) },
          { label: '상체 기울기', value: degrees(torsoLean) },
          { label: '이번 상승', value: ascent === null ? '-' : `${ascent.toFixed(1)}초` },
        ]} />
      )}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="일시정지" onPress={onPause} style={styles.pause}>
          <Icon name="pause" />
        </Pressable>
        <Button label="세트 종료" onPress={onFinish} style={styles.finish} />
      </View>
    </BottomPanel>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  number: { fontVariant: ['tabular-nums'] },
  load: { alignItems: 'flex-end', paddingBottom: spacing.xs },
  cue: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
    borderRadius: radius.md, backgroundColor: colors.surface,
  },
  warning: { backgroundColor: colors.warnSurface },
  cueText: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.xs },
  pause: {
    width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  finish: { flex: 1 },
});
