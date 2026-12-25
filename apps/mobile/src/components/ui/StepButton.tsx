// 값을 한 단계 줄이거나 늘리는 버튼입니다. 꾹 누르면 뗄 때까지 계속 바뀝니다. 회색 카드 위에서는 묻히지 않도록 테두리가 있는 흰 버튼(outlined)을 씁니다.
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, size } from '../../theme';
import Icon from './Icon';

// 꾹 누르는 동안 값을 바꾸는 간격(밀리초)입니다. 원하는 값에서 손을 뗄 수 있을 만큼 천천히 바꿉니다.
const repeatInterval = 120;

type Props = { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled?: boolean; outlined?: boolean };

export default function StepButton({ icon, label, onPress, disabled = false, outlined = false }: Props) {
  // 반복하는 동안 값이 바뀌므로 매번 가장 최근 동작을 부릅니다.
  const latestPress = useRef(onPress);
  latestPress.current = onPress;
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const stop = () => clearInterval(timer.current);
  function repeat() {
    stop();
    latestPress.current();
    timer.current = setInterval(() => latestPress.current(), repeatInterval);
  }

  // 범위 끝에 닿아 버튼이 꺼지거나 화면을 나가면 멈춥니다.
  useEffect(() => {
    if (disabled) clearInterval(timer.current);
    return () => clearInterval(timer.current);
  }, [disabled]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={repeat}
      onPressOut={stop}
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
