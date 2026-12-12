// 모든 세트를 마친 뒤의 요약입니다. 저장하거나 저장하지 않고 닫습니다.
import { useState } from 'react';
import { View } from 'react-native';

import { PageTitle, Section, StepScreen, TopBar } from '../../../components/layout';
import { Button, Card, NoticeCard, StatRow, TextLink } from '../../../components/ui';
import { formatKoreanDate } from '../../../utils/dates';
import { formatLoad } from '../../../workout/plan';
import { totalRepetitions, workoutTip } from '../../../workout/setSummary';
import type { SetResult, WorkoutPlan } from '../../../workout/types';
import SetResultRow from './SetResultRow';

type Props = { plan: WorkoutPlan; results: SetResult[]; startedAt: Date; onSave: () => void; onDiscard: () => void };

export default function SummaryView({ plan, results, startedAt, onSave, onDiscard }: Props) {
  // 요약을 보는 동안 운동 시간이 늘어나지 않도록 처음 열린 순간의 값으로 고정합니다.
  const [minutes] = useState(() => Math.max(1, Math.round((Date.now() - startedAt.getTime()) / 60_000)));
  const tip = workoutTip(results);
  return (
    <StepScreen
      header={<TopBar leading="close" onLeadingPress={onDiscard} />}
      footer={(
        <>
          <Button label="기록 저장" onPress={onSave} />
          <TextLink label="저장하지 않고 닫기" onPress={onDiscard} />
        </>
      )}
    >
      <PageTitle title="운동을 마쳤어요" caption={`${formatKoreanDate(startedAt)}, ${minutes}분`} />
      <Card>
        <StatRow items={[
          { label: '무게', value: plan.loadKg === null ? '미입력' : formatLoad(plan.loadKg) },
          { label: '세트', value: `${results.length}세트` },
          { label: '완료 반복', value: `${totalRepetitions(results)}회` },
        ]} />
      </Card>
      <Section title="세트별 결과">
        <View>
          {results.map((set, index) => <SetResultRow key={index} number={index + 1} set={set} last={index === results.length - 1} />)}
        </View>
      </Section>
      {tip ? <NoticeCard {...tip} /> : null}
    </StepScreen>
  );
}
