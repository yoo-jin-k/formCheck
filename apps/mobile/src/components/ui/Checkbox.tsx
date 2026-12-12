// 동의 항목처럼 켜고 끄는 체크 상자입니다. 글자까지 함께 누를 수 있습니다.
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, size, spacing } from '../../theme';
import AppText from './AppText';
import Icon from './Icon';

type Props = { label: string; checked: boolean; onChange: (checked: boolean) => void };

export default function Checkbox({ label, checked, onChange }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.checked]}>
        {checked ? <Icon name="check" size={18} strokeWidth={2.2} color="inverse" /> : null}
      </View>
      <AppText style={styles.label}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: size.touch },
  box: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.strongLine,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background,
  },
  checked: { backgroundColor: colors.accent, borderColor: colors.accent },
  label: { flexShrink: 1 },
});
