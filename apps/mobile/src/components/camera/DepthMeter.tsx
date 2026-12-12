// 깊이 막대입니다. 위가 서 있는 자세이고 아래로 찰수록 깊게 앉은 상태입니다. 흰 선은 첫 반복의 깊이입니다.
import { StyleSheet, View } from 'react-native';

import { colors, maxTextScale, spacing } from '../../theme';
import { AppText } from '../ui';

// 기준보다 깊게 앉은 것도 보이도록 기준선을 막대 끝이 아니라 이 위치에 둡니다.
const targetPosition = 0.78;
// 첫 반복 전에는 기준이 없어, 깊은 스쿼트의 일반적인 깊이(몸 길이 대비 비율)를 막대 전체로 봅니다.
const fullDepthBeforeTarget = 0.35;

export default function DepthMeter({ depth, target }: { depth: number; target?: number }) {
  const ratio = target ? (depth / target) * targetPosition : depth / fullDepthBeforeTarget;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.meter}>
      <AppText variant="labelBold" color="inverse" maxFontSizeMultiplier={maxTextScale.fixed}>깊이</AppText>
      <View style={styles.track}>
        <View style={[styles.fill, { height: `${Math.min(1, Math.max(0, ratio)) * 100}%` }]} />
        {target ? <View style={styles.target} /> : null}
      </View>
      <AppText variant="label" color="inverse" maxFontSizeMultiplier={maxTextScale.fixed}>{target ? '기준' : ' '}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // 남은 높이에 맞춰 줄어들어 작은 화면에서도 기준선이 가려지지 않습니다.
  meter: { flex: 1, maxHeight: 280, alignItems: 'center', gap: spacing.xxs },
  track: { flex: 1, width: 12, borderRadius: 6, backgroundColor: colors.cameraTrack },
  fill: { width: 12, borderRadius: 6, backgroundColor: colors.accentOnCamera },
  target: {
    position: 'absolute', left: -6, top: `${targetPosition * 100}%`, width: 24, height: 3, borderRadius: 1.5,
    backgroundColor: colors.inverse,
  },
});
