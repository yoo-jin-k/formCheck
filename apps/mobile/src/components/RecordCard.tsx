// 저장된 운동 하나를 요약한 카드입니다. 홈과 기록 화면이 함께 씁니다.
import { StyleSheet, View } from 'react-native';

import type { WorkoutRecord } from '../storage/workouts';
import { spacing } from '../theme';
import { formatLoad } from '../workout/plan';
import { summarizeSet, totalRepetitions } from '../workout/setSummary';
import { AppText, Badge, Card } from './ui';

export default function RecordCard({ record }: { record: WorkoutRecord }) {
  const warnings = record.sets.reduce((sum, set) => sum + summarizeSet(set).depthWarnings, 0);
  const load = record.sets[0]?.loadKg;
  const title = load ? `${record.exercise} ${formatLoad(load)}` : record.exercise;
  return (
    <Card style={styles.card}>
      <View style={styles.texts}>
        <AppText variant="bodyBold">{title}</AppText>
        <AppText variant="caption" color="textSecondary">{record.sets.length}세트, {totalRepetitions(record.sets)}회</AppText>
      </View>
      {warnings ? <Badge label={`깊이 경고 ${warnings}`} kind="warn" /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  // 좁은 화면이나 큰 글자에서는 배지가 다음 줄로 내려갑니다.
  card: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  texts: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
});
