// 무릎 각도, 상체 기울기처럼 숫자와 이름을 같은 폭으로 나란히 보여 줍니다.
import { StyleSheet, View } from 'react-native';

import { colors, maxTextScale } from '../../theme';
import AppText from './AppText';

type Props = { items: readonly { label: string; value: string }[] };

export default function StatRow({ items }: Props) {
  return (
    <View style={styles.row}>
      {items.map((item, index) => (
        <View
          key={item.label}
          accessible
          accessibilityLabel={`${item.label} ${item.value}`}
          style={[styles.cell, index > 0 && styles.divider]}
        >
          <AppText variant="headline" center maxFontSizeMultiplier={maxTextScale.control} style={styles.value}>{item.value}</AppText>
          <AppText variant="label" color="textSecondary" center maxFontSizeMultiplier={maxTextScale.panel}>{item.label}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center' },
  divider: { borderLeftWidth: 1, borderLeftColor: colors.strongLine },
  // 값이 바뀌어도 숫자 폭이 흔들리지 않게 합니다.
  value: { fontVariant: ['tabular-nums'] },
});
