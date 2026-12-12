// 진행률 막대입니다. ratio는 0에서 1 사이이고, 벗어난 값은 양 끝으로 맞춥니다.
import { StyleSheet, View } from 'react-native';

import { colors } from '../../theme';

export default function ProgressBar({ label, ratio }: { label: string; ratio: number }) {
  const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={styles.track}
    >
      <View style={[styles.fill, { width: `${percent}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: colors.strongLine, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
});
