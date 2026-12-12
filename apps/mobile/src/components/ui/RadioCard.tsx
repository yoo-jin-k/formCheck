// 설명이 필요한 선택지를 카드로 보여 줍니다. 여러 장 중 한 장만 고릅니다.
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '../../theme';
import AppText from './AppText';

type Props = { title: string; description: string; selected: boolean; onPress: () => void };

export default function RadioCard({ title, description, selected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={[styles.circle, selected && styles.selected]}>
        {selected ? <View style={styles.dot} /> : null}
      </View>
      <View style={styles.texts}>
        <AppText variant="bodyBold">{title}</AppText>
        <AppText variant="caption" color="textSecondary">{description}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 76, padding: spacing.md,
    borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.strongLine, backgroundColor: colors.background,
  },
  selected: { borderColor: colors.accent },
  circle: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.strongLine,
    alignItems: 'center', justifyContent: 'center',
  },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent },
  texts: { flex: 1, gap: 2 },
});
