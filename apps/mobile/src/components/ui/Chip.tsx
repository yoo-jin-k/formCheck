// 필터처럼 여러 개 중 하나를 고르는 칩입니다.
import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, size, spacing } from '../../theme';
import AppText from './AppText';

type Props = { label: string; selected: boolean; onPress: () => void };

export default function Chip({ label, selected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      // 보이는 높이는 32이고, 누르는 영역은 위아래로 넓혀 44를 맞춥니다.
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
    >
      <AppText variant={selected ? 'calloutBold' : 'callout'} color={selected ? 'inverse' : 'textSecondary'}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: size.chip, justifyContent: 'center', paddingHorizontal: spacing.sm,
    borderRadius: radius.full, backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.text },
});
