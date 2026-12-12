// 값을 한 단계 줄이거나 늘리는 버튼입니다. 회색 카드 위에서는 묻히지 않도록 테두리가 있는 흰 버튼(outlined)을 씁니다.
import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, size } from '../../theme';
import Icon from './Icon';

type Props = { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled?: boolean; outlined?: boolean };

export default function StepButton({ icon, label, onPress, disabled = false, outlined = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, outlined && styles.outlined, pressed && styles.pressed]}
    >
      <Icon name={icon} size={20} color={disabled ? 'textTertiary' : 'text'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, backgroundColor: colors.surface,
  },
  outlined: { borderWidth: 1, borderColor: colors.strongLine, backgroundColor: colors.background },
  pressed: { backgroundColor: colors.fill },
});
