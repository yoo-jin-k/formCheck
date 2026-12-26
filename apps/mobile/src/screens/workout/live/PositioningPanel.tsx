// 전신 맞추기 단계의 확인 항목입니다.
import { StyleSheet, View } from 'react-native';

import { BottomPanel } from '../../../components/layout';
import { AppText, Icon } from '../../../components/ui';
import { colors, maxTextScale, spacing } from '../../../theme';
import type { CameraSetup } from '../../../workout/exerciseInfo';
import type { PositioningCheck } from '../../../workout/positioning';

// 큰 글자에서도 카메라 영상이 보여야 위치를 맞출 수 있으므로, 운동 중 패널과 같은 크기까지만 키웁니다.
const textScale = maxTextScale.panel;

const guides: Record<CameraSetup, { title: string; caption: string }> = {
  front: { title: '정면을 보고 양발을 모아 주세요', caption: '팔을 내리고 멈추면 3초 뒤 자동으로 시작해요.' },
  standing: { title: '전신을 화면에 맞춰 주세요', caption: '똑바로 서 있으면 3초 뒤 자동으로 시작해요.' },
  // 바를 든 채 기다리지 않도록 카운트다운 없이 시작합니다(session.ts).
  lying: { title: '누운 몸과 팔을 화면에 맞춰 주세요', caption: '바를 잡고 팔을 펴면 바로 세기 시작해요.' },
  floor: { title: '바닥에 있는 몸을 화면에 맞춰 주세요', caption: '시작 자세로 잠시 멈추면 3초 뒤 자동으로 시작해요.' },
};

type Props = {
  setup: CameraSetup;
  checks: PositioningCheck[];
};

export default function PositioningPanel({ setup, checks }: Props) {
  const { title, caption } = guides[setup];
  return (
    <BottomPanel>
      <AppText variant="headline" maxFontSizeMultiplier={textScale}>{title}</AppText>
      <View style={styles.checks}>
        {checks.map(({ key, label, passed }) => (
          <View key={key} accessible accessibilityLabel={`${label}, ${passed ? '확인됨' : '확인 전'}`} style={styles.check}>
            <View style={[styles.mark, passed && styles.passed]}>
              {passed ? <Icon name="check" size={16} strokeWidth={2.4} color="inverse" /> : null}
            </View>
            <AppText variant={passed ? 'body' : 'bodyMedium'} color={passed ? 'textSecondary' : 'text'} maxFontSizeMultiplier={textScale} style={styles.label}>{label}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" color="textSecondary" maxFontSizeMultiplier={textScale}>{caption}</AppText>
    </BottomPanel>
  );
}

const styles = StyleSheet.create({
  checks: { gap: spacing.sm },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.strongLine, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center',
  },
  label: { flex: 1 },
  passed: { borderStyle: 'solid', borderColor: colors.text, backgroundColor: colors.text },
});
