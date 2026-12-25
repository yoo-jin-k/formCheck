// 기록 화면입니다. 위에는 종목별 분석으로 가는 목록을, 아래에는 저장한 운동을 최근 날짜부터 보여 줍니다. 달력은 이후에 더합니다.
import { useNavigation } from '@react-navigation/native';
import { View } from 'react-native';

import { PageTitle, Screen, Section } from '../../components/layout';
import RecordCard from '../../components/RecordCard';
import { EmptyState, ListRow } from '../../components/ui';
import { useRecords } from '../../storage/useRecords';
import type { WorkoutRecord } from '../../storage/workouts';
import SyncNotice from './SyncNotice';
import { formatKoreanDate, parseDay } from '../../utils/dates';
import { exerciseGroups } from '../../workout/exerciseStats';

// 이미 날짜순으로 정렬된 기록을 날짜별로 묶습니다.
function groupByDay(records: WorkoutRecord[]) {
  const days = new Map<string, WorkoutRecord[]>();
  for (const record of records) days.set(record.day, [...(days.get(record.day) ?? []), record]);
  return [...days];
}

export default function RecordsScreen() {
  const navigation = useNavigation();
  const records = useRecords();
  return (
    <Screen>
      <PageTitle title="기록" />
      <SyncNotice />
      {records.length ? (
        <Section title="종목별 분석">
          <View>
            {exerciseGroups(records).map((group, index, groups) => (
              <ListRow
                key={group.name}
                icon="chart"
                title={group.name}
                caption={`기록 ${group.workouts}번, 마지막 ${formatKoreanDate(parseDay(group.lastDay))}`}
                onPress={() => navigation.navigate('ExerciseStats', { exercise: group.name })}
                last={index === groups.length - 1}
              />
            ))}
          </View>
        </Section>
      ) : null}
      {records.length ? groupByDay(records).map(([day, items]) => (
        <Section key={day} title={formatKoreanDate(parseDay(day))}>
          {items.map(record => (
            <RecordCard key={record.id} record={record} onPress={() => navigation.navigate('RecordDetail', { id: record.id })} />
          ))}
        </Section>
      )) : (
        <EmptyState
          icon="chart"
          title="아직 기록이 없어요"
          description="첫 운동을 저장하면 여기에 쌓여요."
          action={{ label: '운동 시작하기', onPress: () => navigation.navigate('ExerciseSelect') }}
        />
      )}
    </Screen>
  );
}
