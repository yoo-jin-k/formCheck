// 판정이 멈춘 이유와 해결 방법을 화면 위쪽에 알립니다.
import { StyleSheet, View } from 'react-native';

import { AppText, Icon } from '../../../components/ui';
import { colors, radius, spacing } from '../../../theme';

export default function HoldBanner({ title, description }: { title: string; description: string }) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.banner}>
      <Icon name="alert" />
      <View style={styles.texts}>
        <AppText variant="calloutBold">{title}</AppText>
        <AppText variant="callout" color="textSecondary">{description}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row', gap: spacing.sm, marginHorizontal: spacing.lg, padding: spacing.md,
    borderRadius: radius.lg, backgroundColor: colors.background,
  },
  texts: { flex: 1 },
});
