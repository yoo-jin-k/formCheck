// 남은 휴식 시간을 원으로 보여 주고 늘리거나 건너뜁니다.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText, Button, Card } from '../../../components/ui';
import { colors, maxTextScale, spacing, useResponsive } from '../../../theme';

const diameter = 144;
const stroke = 9;
const radius = (diameter - stroke) / 2;
const circumference = 2 * Math.PI * radius;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

type Props = { left: number; total: number; onAdjust: (seconds: number) => void; onSkip: () => void };

export default function RestTimer({ left, total, onAdjust, onSkip }: Props) {
  // 글자를 크게 쓰면 세 버튼이 한 줄에 들어가지 않아 다음 줄로 내립니다.
  const { largeText } = useResponsive();
  const actionStyle = [styles.action, largeText && styles.wideAction];
  const ratio = total ? left / total : 0;
  return (
    <Card style={styles.card}>
      <View accessible accessibilityRole="timer" accessibilityLabel={`남은 휴식 ${left}초`} style={styles.circle}>
        <Svg width={diameter} height={diameter} style={StyleSheet.absoluteFill}>
          <Circle cx={diameter / 2} cy={diameter / 2} r={radius} stroke={colors.strongLine} strokeWidth={stroke} fill="none" />
          <Circle
            cx={diameter / 2} cy={diameter / 2} r={radius} stroke={colors.accent} strokeWidth={stroke} fill="none" strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - ratio)}
            // 원은 오른쪽에서 시작하므로 위쪽에서 시작하도록 돌립니다.
            transform={`rotate(-90 ${diameter / 2} ${diameter / 2})`}
          />
        </Svg>
        <AppText variant="display" maxFontSizeMultiplier={maxTextScale.fixed} style={styles.time}>{clock(left)}</AppText>
        <AppText variant="caption" color="textSecondary" maxFontSizeMultiplier={maxTextScale.fixed}>남은 휴식</AppText>
      </View>
      <View style={styles.actions}>
        <Button size="M" kind="outline" label="-15초" onPress={() => onAdjust(-15)} style={actionStyle} />
        <Button size="M" kind="outline" label="+15초" onPress={() => onAdjust(15)} style={actionStyle} />
        <Button size="M" kind="outline" label="건너뛰기" onPress={onSkip} style={actionStyle} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: spacing.md },
  circle: { width: diameter, height: diameter, alignItems: 'center', justifyContent: 'center' },
  time: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  action: { flexGrow: 1, flexBasis: '28%', paddingHorizontal: spacing.xxs },
  wideAction: { flexBasis: '45%' },
});
