// 휴대폰과 사람의 위치를 위에서 본 그림입니다.
// floor는 바닥 운동(푸시업, 힙 브리지, 플랭크)입니다. 몸이 휴대폰 방향과 직각으로 길게 놓여야 옆모습 전체가 화면에 들어옵니다.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { AppText, Card } from '../../../components/ui';
import { colors, spacing } from '../../../theme';

type Props = { floor?: boolean };

export default function SetupDiagram({ floor = false }: Props) {
  const description = floor
    ? '위에서 본 배치. 휴대폰을 무릎 높이에 두고 2~3미터 떨어진 곳에 매트를 휴대폰과 나란히 놓아, 바닥에 있는 몸 옆면이 휴대폰을 향하게 합니다.'
    : '위에서 본 배치. 휴대폰을 허리 높이에 두고 2~3미터 떨어져 몸 옆면이 휴대폰을 향하게 섭니다.';
  return (
    <Card accessible accessibilityLabel={description}>
      <AppText variant="captionBold" color="textSecondary">위에서 본 모습</AppText>
      <View style={styles.distance}><AppText variant="calloutBold">2~3m</AppText></View>
      <Svg width="100%" height={72} viewBox="0 0 300 72">
        <Rect x={38} y={14} width={24} height={44} rx={6} fill={colors.background} stroke={colors.text} strokeWidth={2} />
        <Path d="M70 10l18 26-18 26" fill="none" stroke={colors.strongLine} strokeWidth={1.5} strokeDasharray="3 4" />
        <Line x1={74} y1={36} x2={198} y2={36} stroke={colors.textSecondary} strokeWidth={1.5} strokeDasharray="4 4" />
        {floor ? (
          // 매트와 그 위에 길게 놓인 몸입니다. 위쪽 원이 머리입니다.
          <>
            <Rect x={214} y={2} width={40} height={68} rx={6} fill={colors.background} stroke={colors.strongLine} strokeWidth={1.5} />
            <Circle cx={234} cy={13} r={7} fill={colors.background} stroke={colors.text} strokeWidth={2} />
            <Path d="M234 20v44" fill="none" stroke={colors.text} strokeWidth={2} />
          </>
        ) : (
          <>
            <Circle cx={234} cy={36} r={26} fill={colors.background} stroke={colors.text} strokeWidth={2} />
            <Path d="M234 10v52 M260 36h18m-6-6l6 6-6 6" fill="none" stroke={colors.text} strokeWidth={2} />
          </>
        )}
      </Svg>
      <View style={styles.labels}>
        <AppText variant="label" color="textSecondary" center style={styles.label}>{floor ? '휴대폰\n무릎 높이' : '휴대폰\n허리 높이'}</AppText>
        <AppText variant="label" color="textSecondary" center style={styles.label}>{floor ? '매트를\n휴대폰과 나란히' : '몸 옆면이\n휴대폰을 향하게'}</AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  distance: { alignItems: 'center', marginTop: spacing.sm },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  label: { width: '36%' },
});
