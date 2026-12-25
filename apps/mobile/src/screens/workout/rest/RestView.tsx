// 세트를 마친 뒤의 휴식 화면입니다. 남은 시간과 방금 세트의 결과를 함께 보여 줍니다.
import { StyleSheet } from 'react-native';

import { StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, Card, ListRow } from '../../../components/ui';
import { spacing } from '../../../theme';
import type { SessionSnapshot } from '../../../workout/session';
import { exerciseInfo, formatCount } from '../../../workout/exerciseInfo';
import { formatAscentChange, formatLeanChange, summarizeSet } from '../../../workout/setSummary';
import type { WorkoutPlan } from '../../../workout/types';
import DepthChart from './DepthChart';
import RestTimer from './RestTimer';

type Props = {
  plan: WorkoutPlan;
  state: SessionSnapshot;
  onClose: () => void;
  onAdjust: (seconds: number) => void;
  onSkip: () => void;
};

export default function RestView({ plan, state, onClose, onAdjust, onSkip }: Props) {
  const set = state.results[state.results.length - 1];
  const summary = summarizeSet(set);
  return (
    <StepScreen
      header={(
        <TopBar
          title={`${state.setNumber}세트 완료`}
          leading="close"
          onLeadingPress={onClose}
          trailing={`${plan.targetSets - state.setNumber}세트 남음`}
        />
      )}
      footer={<Button label="다음 세트 시작" onPress={onSkip} />}
    >
      <RestTimer left={state.restLeft} total={state.restTotal} onAdjust={onAdjust} onSkip={onSkip} />
      {summary.repetitions.length ? (
        <>
          <DepthChart summary={summary} />
          <Card style={styles.changes}>
            <ListRow title="깊이 유지" value={`${summary.keptDepth} / ${summary.repetitions.length}회`} />
            <ListRow title="상체 기울기 변화" value={formatLeanChange(summary.leanChange)} />
            <ListRow title="상승 속도 변화" value={formatAscentChange(summary.ascentChangePercent)} last />
          </Card>
        </>
      ) : exerciseInfo[plan.exercise].hold ? (
        <Card style={styles.changes}>
          <ListRow title="버틴 시간" value={set.count === null ? '측정 못 함' : formatCount(plan.exercise, set.count)} last />
        </Card>
      ) : exerciseInfo[plan.exercise].countOnlyNotice ? (
        <Card style={styles.changes}>
          <ListRow title="완료 반복" value={set.count === null ? '측정 못 함' : `${set.count}회`} />
          <ListRow title="상승 속도 변화" value={formatAscentChange(summary.ascentChangePercent)} last />
        </Card>
      ) : (
        <Card><AppText variant="callout" color="textSecondary">이 세트는 측정한 반복이 없어 깊이를 비교하지 않았어요.</AppText></Card>
      )}
    </StepScreen>
  );
}

const styles = StyleSheet.create({ changes: { paddingVertical: spacing.xxs } });
