// 종목 하나의 기록을 그래프로 보여 주는 화면입니다(F-14). 기록 화면의 "종목별 분석"이나 기록 상세에서 엽니다.
// 기간과 볼 값을 고르고, 그래프의 칸을 누르면 그날의 값을 위쪽에 크게 보여 줍니다.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import TrendChart from '../../../components/charts/TrendChart';
import { PageTitle, Section, StepScreen, TopBar } from '../../../components/layout';
import RecordCard from '../../../components/RecordCard';
import { AppText, Card, EmptyState, Segmented, StatRow } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import { useRecords } from '../../../storage/useRecords';
import { spacing } from '../../../theme';
import { formatKoreanDate, parseDay } from '../../../utils/dates';
import { isHoldExerciseName } from '../../../workout/exerciseInfo';
import { exerciseTrend, periods, shortDay } from '../../../workout/exerciseStats';
import type { Period } from '../../../workout/exerciseStats';
import { formatLoad } from '../../../workout/plan';
import { trendInsight } from './insight';
import { availableMetrics } from './metrics';
import type { MetricKey } from './metrics';

export default function ExerciseStatsScreen({ navigation, route }: RootScreenProps<'ExerciseStats'>) {
  const { exercise } = route.params;
  const records = useRecords();
  const [period, setPeriod] = useState<Period>('3m');
  const [metricKey, setMetricKey] = useState<MetricKey>('load');
  const [selected, setSelected] = useState<number | null>(null);
  const trend = useMemo(() => exerciseTrend(records, exercise, period, new Date()), [records, exercise, period]);
  const hold = isHoldExerciseName(exercise);
  const options = availableMetrics(trend.points, hold);
  // 고른 값이 이 기간에 없으면(맨몸 운동의 무게 등) 있는 값 중 첫 번째를 보여 줍니다.
  const metric = options.find(item => item.key === metricKey) ?? options[0];
  const periodLabel = periods.find(item => item.value === period)?.label ?? '';
  // 아무 칸도 누르지 않았으면 가장 최근 기록을 보여 줍니다.
  const index = selected !== null && selected < trend.points.length ? selected : trend.points.length - 1;
  const point = trend.points[index];
  const value = metric && point ? metric.read(point) : null;
  const recent = records.filter(record => trend.points.some(item => item.id === record.id)).slice(0, 10);

  function changePeriod(next: Period) {
    setPeriod(next);
    setSelected(null);
  }

  function changeMetric(next: MetricKey) {
    setMetricKey(next);
    setSelected(null);
  }

  return (
    <StepScreen header={<TopBar title="종목 분석" onLeadingPress={navigation.goBack} />}>
      <PageTitle title={exercise} caption={`${periodLabel} 동안 ${trend.workouts}번 운동했어요`} />
      <Segmented options={periods} value={period} onChange={changePeriod} />
      <Card>
        <StatRow items={[
          { label: '운동', value: `${trend.workouts}번` },
          { label: '최고 무게', value: trend.bestLoadKg === null ? '-' : formatLoad(trend.bestLoadKg) },
          { label: '깊이 유지', value: trend.depthKeptPercent === null ? '-' : `${trend.depthKeptPercent}%` },
        ]} />
      </Card>
      {metric && point ? (
        <Card style={styles.chartCard}>
          {options.length > 1 ? (
            <Segmented options={options.map(item => ({ value: item.key, label: item.label }))} value={metric.key} onChange={changeMetric} />
          ) : null}
          <View>
            <AppText variant="caption" color="textSecondary">{formatKoreanDate(parseDay(point.day))}</AppText>
            <AppText variant="titleM">{value === null ? '기록 없음' : metric.format(value)}</AppText>
            {point.unmeasuredSets ? (
              <AppText variant="caption" color="textSecondary">{`세지 못한 세트 ${point.unmeasuredSets}개는 빠졌어요.`}</AppText>
            ) : null}
          </View>
          <TrendChart
            kind={metric.kind}
            values={trend.points.map(metric.read)}
            labels={trend.points.map(item => shortDay(item.day))}
            format={metric.format}
            reference={metric.key === 'depth' ? 100 : undefined}
            selected={index}
            onSelect={setSelected}
            accessibilityLabel={`${exercise} ${metric.label} 그래프, 기록 ${trend.points.length}개. 아래 목록에서 날짜별 기록을 볼 수 있어요.`}
          />
          <AppText variant="caption" color="textSecondary">{metric.description}</AppText>
          {trendInsight(trend, metric.key, periodLabel, hold) ? (
            <AppText variant="callout">{trendInsight(trend, metric.key, periodLabel, hold)}</AppText>
          ) : null}
        </Card>
      ) : (
        <EmptyState
          icon="chart"
          title={`${periodLabel} 동안 기록이 없어요`}
          description={period === 'all' ? '이 종목을 저장하면 여기에 그래프가 생겨요.' : '기간을 전체로 바꿔 보세요.'}
          action={period === 'all' ? undefined : { label: '전체 기간 보기', onPress: () => changePeriod('all') }}
        />
      )}
      {recent.length ? (
        <Section title="최근 기록">
          {recent.map(record => (
            <RecordCard key={record.id} record={record} onPress={() => navigation.navigate('RecordDetail', { id: record.id })} />
          ))}
        </Section>
      ) : null}
    </StepScreen>
  );
}

const styles = StyleSheet.create({ chartCard: { gap: spacing.sm } });
