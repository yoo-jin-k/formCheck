// 이번 주 7일입니다. 운동한 날은 검은 원과 체크로, 오늘은 아래 파란 점으로 표시합니다.
import { StyleSheet, View } from 'react-native';

import { dayKey } from '@formcheck/core/workout-records.js';

import { AppText, Icon } from '../../components/ui';
import { colors, maxTextScale, spacing } from '../../theme';
import { formatKoreanDate, getWeekDays } from '../../utils/dates';

export default function WeekStrip({ today, workoutDays }: { today: Date; workoutDays: Set<string> }) {
  return (
    <View style={styles.row}>
      {getWeekDays(today).map(({ name, date, isToday }) => {
        const done = workoutDays.has(dayKey(date));
        const label = [formatKoreanDate(date), isToday && '오늘', done && '운동함'].filter(Boolean).join(', ');
        return (
          <View key={name} accessible accessibilityLabel={label} style={styles.day}>
            <AppText variant="label" color="textSecondary">{name}</AppText>
            <View style={[styles.circle, done && styles.done]}>
              {/* 원 크기가 고정이라 글자는 조금만 커지게 합니다. */}
              {done ? <Icon name="check" size={18} strokeWidth={2.2} color="inverse" />
                : <AppText variant="callout" color="textSecondary" maxFontSizeMultiplier={maxTextScale.fixed}>{date.getDate()}</AppText>}
            </View>
            <View style={[styles.dot, isToday && styles.today]} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs },
  circle: {
    width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.strongLine,
    alignItems: 'center', justifyContent: 'center',
  },
  done: { borderColor: colors.text, backgroundColor: colors.text },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  today: { backgroundColor: colors.accent },
});
