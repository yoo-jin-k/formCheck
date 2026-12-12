// 달력과 추세처럼 같은 화면의 보기 방식을 바꾸는 선택 막대입니다.
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, size, useResponsive } from '../../theme';
import AppText from './AppText';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export default function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  // 글자를 크게 쓰면 한 칸에 들어가지 않으므로 위아래로 놓습니다.
  const { largeText } = useResponsive();
  return (
    <View accessibilityRole="tablist" style={[styles.track, largeText && styles.stacked]}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.option, largeText && styles.stackedOption, selected && styles.selected]}
          >
            <AppText variant={selected ? 'calloutBold' : 'callout'} color={selected ? 'text' : 'textSecondary'}>{option.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', minHeight: size.touch, padding: 3, borderRadius: radius.md, backgroundColor: colors.surface },
  option: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md - 3, borderWidth: 1, borderColor: 'transparent',
  },
  stacked: { flexDirection: 'column' },
  stackedOption: { flex: 0, minHeight: size.touch },
  selected: { backgroundColor: colors.background, borderColor: colors.line },
});
