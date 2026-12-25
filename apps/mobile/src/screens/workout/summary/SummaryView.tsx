// 모든 세트를 마친 뒤의 요약입니다. 저장하거나 저장하지 않고 닫습니다.
import { useState } from 'react';
import { View } from 'react-native';

import type { Recordings } from '../../../../modules/pose-camera';
import SetResultRow from '../../../components/SetResultRow';
import { PageTitle, Section, StepScreen, TopBar } from '../../../components/layout';
import { Card, NoticeCard, StatRow } from '../../../components/ui';
import { formatKoreanDate } from '../../../utils/dates';
import { exerciseInfo, formatCount } from '../../../workout/exerciseInfo';
import { formatLoad } from '../../../workout/plan';
import { formatSize } from '../../../workout/recording';
import { totalRepetitions, workoutTip } from '../../../workout/setSummary';
import type { SetResult, WorkoutPlan } from '../../../workout/types';
import SummaryActions from './SummaryActions';

type Props = {
  plan: WorkoutPlan;
  results: SetResult[];
  startedAt: Date;
  recordings: Recordings | null;
  saving: boolean;
  needsLogin: boolean;
  onSaveAll: () => void;
  onSaveRecord: () => void;
  onDiscard: () => void;
};

export default function SummaryView({ plan, results, startedAt, recordings, saving, needsLogin, onSaveAll, onSaveRecord, onDiscard }: Props) {
  // 요약을 보는 동안 운동 시간이 늘어나지 않도록 처음 열린 순간의 값으로 고정합니다.
  const [minutes] = useState(() => Math.max(1, Math.round((Date.now() - startedAt.getTime()) / 60_000)));
  const tip = workoutTip(results);
  const { hold } = exerciseInfo[plan.exercise];
  return (
    <StepScreen
      header={<TopBar leading="close" onLeadingPress={saving ? () => undefined : onDiscard} />}
      footer={(
        <SummaryActions
          recordings={recordings}
          saving={saving}
          needsLogin={needsLogin}
          onSaveAll={onSaveAll}
          onSaveRecord={onSaveRecord}
          onDiscard={onDiscard}
        />
      )}
    >
      <PageTitle title="운동을 마쳤어요" caption={`${formatKoreanDate(startedAt)}, ${minutes}분`} />
      <Card>
        <StatRow items={[
          { label: '무게', value: plan.loadKg === null ? '미입력' : formatLoad(plan.loadKg) },
          { label: '세트', value: `${results.length}세트` },
          { label: hold ? '버틴 시간' : '완료 반복', value: formatCount(plan.exercise, totalRepetitions(results)) },
        ]} />
      </Card>
      {recordings?.count ? (
        <NoticeCard
          title={`운동 영상 ${recordings.count}개, ${formatSize(recordings.bytes)}`}
          description="저장하면 기록에서 다시 볼 수 있어요. 저장하지 않으면 바로 지워요."
        />
      ) : null}
      <Section title="세트별 결과">
        <View>
          {results.map((set, index) => <SetResultRow key={index} number={index + 1} set={set} last={index === results.length - 1} exercise={plan.exercise} />)}
        </View>
      </Section>
      {tip ? <NoticeCard {...tip} /> : null}
    </StepScreen>
  );
}
