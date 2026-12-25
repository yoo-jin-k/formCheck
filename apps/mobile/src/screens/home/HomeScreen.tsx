// 홈 화면입니다. 이번 주 운동과 시작 버튼, 지난 운동을 보여 줍니다.
// 영상으로 분석하기 버튼은 영상 분석 화면을 만들 때 더합니다.
import { useNavigation } from '@react-navigation/native';

import { PageTitle, Screen, Section } from '../../components/layout';
import RecordCard from '../../components/RecordCard';
import { Button, NoticeCard } from '../../components/ui';
import { useRecords } from '../../storage/useRecords';
import { useToday } from '../../utils/useToday';
import { formatKoreanDate, parseDay } from '../../utils/dates';
import { workoutTip } from '../../workout/setSummary';
import WeekStrip from './WeekStrip';

export default function HomeScreen() {
  const navigation = useNavigation();
  const today = useToday();
  const records = useRecords();
  const last = records[0];
  const tip = last && workoutTip(last.sets);
  return (
    <Screen>
      <PageTitle title="오늘" caption={formatKoreanDate(today)} />
      <Section title="이번 주"><WeekStrip today={today} workoutDays={new Set(records.map(record => record.day))} /></Section>
      <Button icon="camera" label="운동 시작하기" onPress={() => navigation.navigate('ExerciseSelect')} />
      {last ? (
        <Section title={`지난 운동, ${formatKoreanDate(parseDay(last.day))}`}>
          <RecordCard record={last} onPress={() => navigation.navigate('RecordDetail', { id: last.id })} />
          {tip ? <NoticeCard {...tip} /> : null}
        </Section>
      ) : null}
    </Screen>
  );
}
