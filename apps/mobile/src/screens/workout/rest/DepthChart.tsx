// 반복별 깊이를 첫 반복과 비교한 막대입니다. 허용 범위를 벗어난 반복은 주의 색으로 표시합니다.
import { StyleSheet, View } from 'react-native';

import { AppText, Card } from '../../../components/ui';
import { colors, maxTextScale, spacing } from '../../../theme';
import { describeDepth } from '../../../workout/setSummary';
import type { SetSummary } from '../../../workout/setSummary';

const chartHeight = 72;
// 막대가 이보다 많으면 폭이 좁아 번호가 겹치므로 번호를 숨깁니다.
const maxNumberedBars = 12;

export default function DepthChart({ summary }: { summary: SetSummary }) {
  const { repetitions } = summary;
  // 첫 반복보다 깊은 반복도 잘리지 않도록 가장 깊은 반복을 막대 최대 높이로 둡니다.
  const highest = Math.max(1, ...repetitions.map(item => item.ratio));
  const spokenValues = repetitions.map(item => `${item.number}회 ${Math.round(item.ratio * 100)}%`).join(', ');
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="headline">반복별 깊이</AppText>
        <AppText variant="caption" color="textSecondary">첫 반복 = 100%</AppText>
      </View>
      <View accessible accessibilityLabel={spokenValues} style={styles.chart}>
        {repetitions.map(({ number, ratio, shallow, deep }) => (
          <View key={number} style={styles.column}>
            <View style={[styles.bar, { height: (ratio / highest) * chartHeight }, (shallow || deep) && styles.warning]} />
            {repetitions.length <= maxNumberedBars ? (
              <AppText variant="label" color="textSecondary" maxFontSizeMultiplier={maxTextScale.fixed}>{number}</AppText>
            ) : null}
          </View>
        ))}
      </View>
      <AppText variant="caption" color="textSecondary">{describeDepth(summary)}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xxs },
  // 반복이 한두 번뿐일 때 막대가 지나치게 넓어지지 않게 합니다.
  column: { flex: 1, maxWidth: 48, alignItems: 'center', gap: spacing.xxs },
  bar: { alignSelf: 'stretch', borderRadius: 6, backgroundColor: colors.text },
  warning: { backgroundColor: colors.warn },
});
