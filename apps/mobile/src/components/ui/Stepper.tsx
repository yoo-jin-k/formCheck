// 반복 수나 무게를 한 단계씩 바꿉니다. 범위를 벗어나는 버튼은 누를 수 없게 합니다.
import { StyleSheet, View } from 'react-native';

import { spacing } from '../../theme';
import AppText from './AppText';
import StepButton from './StepButton';

type Props = {
  label: string;
  value: number;
  unit: string;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
};

export default function Stepper({ label, value, unit, onChange, step = 1, min = 0, max = Infinity }: Props) {
  const change = (amount: number) => onChange(Math.min(max, Math.max(min, value + amount)));
  return (
    <View style={styles.row}>
      <StepButton icon="minus" label={`${label} 줄이기`} disabled={value <= min} onPress={() => change(-step)} />
      <View style={styles.value} accessible accessibilityLabel={`${label} ${value}${unit}`} accessibilityLiveRegion="polite">
        <AppText variant="bodyBold">{value}</AppText>
        <AppText variant="callout" color="textSecondary">{unit}</AppText>
      </View>
      <StepButton icon="plus" label={`${label} 늘리기`} disabled={value >= max} onPress={() => change(step)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  value: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.xxs,
    minWidth: 76, paddingHorizontal: spacing.xs,
  },
});
