// 전신 맞추기 단계의 확인 항목입니다.
import { StyleSheet, View } from 'react-native';

import { BottomPanel } from '../../../components/layout';
import { AppText, Icon } from '../../../components/ui';
import { colors, spacing } from '../../../theme';
import type { PositioningCheck } from '../../../workout/positioning';

export default function PositioningPanel({ checks }: { checks: PositioningCheck[] }) {
  return (
    <BottomPanel>
      <AppText variant="headline">전신을 화면에 맞춰 주세요</AppText>
      <View style={styles.checks}>
        {checks.map(({ key, label, passed }) => (
          <View key={key} accessible accessibilityLabel={`${label}, ${passed ? '확인됨' : '확인 전'}`} style={styles.check}>
            <View style={[styles.mark, passed && styles.passed]}>
              {passed ? <Icon name="check" size={16} strokeWidth={2.4} color="inverse" /> : null}
            </View>
            <AppText variant={passed ? 'body' : 'bodyMedium'} color={passed ? 'textSecondary' : 'text'}>{label}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" color="textSecondary">똑바로 서 있으면 3초 뒤 자동으로 시작해요.</AppText>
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
  passed: { borderStyle: 'solid', borderColor: colors.text, backgroundColor: colors.text },
});
