// 작은 상태 표시입니다. warn은 자세 주의, accent는 영상 인증처럼 강조할 상태에 씁니다.
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '../../theme';
import type { ColorName } from '../../theme';
import AppText from './AppText';

type Kind = 'solid' | 'outline' | 'soft' | 'warn' | 'accent';

const kinds: Record<Kind, { background: string; border: string; label: ColorName }> = {
  solid: { background: colors.text, border: colors.text, label: 'inverse' },
  outline: { background: colors.background, border: colors.strongLine, label: 'textSecondary' },
  soft: { background: colors.fill, border: colors.fill, label: 'text' },
  warn: { background: colors.warnSurface, border: colors.warnSurface, label: 'warnText' },
  accent: { background: colors.accent, border: colors.accent, label: 'inverse' },
};

export default function Badge({ label, kind = 'outline' }: { label: string; kind?: Kind }) {
  const look = kinds[kind];
  return (
    <View style={[styles.badge, { backgroundColor: look.background, borderColor: look.border }]}>
      <AppText variant="labelBold" color={look.label}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: 22, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: spacing.xs,
    borderRadius: radius.full, borderWidth: 1,
  },
});
