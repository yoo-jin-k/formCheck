// 벤치프레스를 찍을 때 휴대폰과 벤치의 위치를 위에서 본 그림입니다.
// 휴대폰을 어깨 바로 옆이 아니라 발 쪽에 두어야 바를 내렸을 때 원판이 팔을 가리지 않습니다.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';

import { AppText, Card } from '../../../components/ui';
import { colors, spacing } from '../../../theme';

export default function BenchDiagram() {
  return (
    <Card accessible accessibilityLabel="위에서 본 배치. 벤치에서 2~3미터 떨어진 옆에서 발 쪽으로 조금 옮겨 휴대폰을 두고, 어깨 쪽을 비스듬히 찍습니다.">
      <AppText variant="captionBold" color="textSecondary">위에서 본 모습</AppText>
      <View style={styles.ends}>
        <AppText variant="label" color="textSecondary">머리</AppText>
        <AppText variant="label" color="textSecondary">발</AppText>
      </View>
      <Svg width="100%" height={132} viewBox="0 0 300 132">
        {/* 벤치, 누운 사람, 바벨과 원판입니다. 왼쪽이 머리입니다. */}
        <Rect x={44} y={24} width={150} height={26} rx={6} fill={colors.background} stroke={colors.strongLine} strokeWidth={1.5} />
        <Circle cx={62} cy={37} r={9} fill={colors.background} stroke={colors.text} strokeWidth={2} />
        <Rect x={74} y={28} width={72} height={18} rx={9} fill={colors.background} stroke={colors.text} strokeWidth={2} />
        <Line x1={146} y1={33} x2={212} y2={26} stroke={colors.text} strokeWidth={2} />
        <Line x1={146} y1={41} x2={212} y2={48} stroke={colors.text} strokeWidth={2} />
        <Line x1={92} y1={2} x2={92} y2={72} stroke={colors.text} strokeWidth={3} />
        <Rect x={88} y={4} width={8} height={10} rx={2} fill={colors.text} />
        <Rect x={88} y={60} width={8} height={10} rx={2} fill={colors.text} />
        {/* 휴대폰에서 가슴까지의 방향입니다. 원판의 발 쪽으로 지나갑니다. */}
        <Line x1={196} y1={100} x2={116} y2={50} stroke={colors.textSecondary} strokeWidth={1.5} strokeDasharray="4 4" />
        <Rect x={196} y={94} width={36} height={18} rx={5} fill={colors.background} stroke={colors.text} strokeWidth={2} transform="rotate(-32 214 103)" />
      </Svg>
      <AppText variant="label" color="textSecondary" center>벤치에서 2~3m 떨어져, 어깨 옆보다 발 쪽에 휴대폰을 둬요</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
});
