// 버튼입니다. 화면의 가장 중요한 행동 하나에만 primary(검정)를 씁니다.
import { Pressable, StyleSheet } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors, maxTextScale, radius, spacing } from '../../theme';
import type { ColorName } from '../../theme';
import AppText from './AppText';
import Icon from './Icon';
import type { IconName } from './iconPaths';

type Kind = 'primary' | 'secondary' | 'outline';
type Size = 'L' | 'M' | 'S';

type Props = {
  label: string;
  onPress: () => void;
  kind?: Kind;
  size?: Size;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const kinds: Record<Kind, { background: string; border: string; label: ColorName }> = {
  primary: { background: colors.text, border: colors.text, label: 'inverse' },
  secondary: { background: colors.surface, border: colors.surface, label: 'text' },
  outline: { background: colors.background, border: colors.strongLine, label: 'text' },
};
const disabledKind = { background: colors.fill, border: colors.fill, label: 'textTertiary' as ColorName };

// 작은 버튼은 보이는 높이가 36이라 hitSlop으로 누르는 영역을 44까지 넓힙니다.
const sizes: Record<Size, { minHeight: number; borderRadius: number; hitSlop: number }> = {
  L: { minHeight: 56, borderRadius: radius.lg, hitSlop: 0 },
  M: { minHeight: 48, borderRadius: radius.md, hitSlop: 0 },
  S: { minHeight: 36, borderRadius: radius.sm, hitSlop: 4 },
};

export default function Button({ label, onPress, kind = 'primary', size = 'L', icon, disabled = false, style }: Props) {
  const look = disabled ? disabledKind : kinds[kind];
  const { hitSlop, ...box } = sizes[size];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, box, { backgroundColor: look.background, borderColor: look.border }, pressed && styles.pressed, style,
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={look.label} /> : null}
      <AppText variant={size === 'S' ? 'calloutBold' : 'button'} color={look.label} center maxFontSizeMultiplier={maxTextScale.control}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.md, borderWidth: 1,
  },
  pressed: { opacity: 0.75 },
});
