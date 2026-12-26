// 영상에서 센 결과입니다. 위쪽에 고정한 영상으로 반복마다 구간을 다시 보고, 첫 반복보다 얕았던 반복을 그래프와 목록으로 찾습니다.
import { useMemo, useState } from 'react';

import ReviewTimeline from '../../../components/charts/ReviewTimeline';
import TrendChart from '../../../components/charts/TrendChart';
import { PageTitle, Section, StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, Card, Checkbox, NoticeCard, StatRow, TextLink } from '../../../components/ui';
import { maxTextScale } from '../../../theme';
import { exerciseInfo, formatCount } from '../../../workout/exerciseInfo';
import { holdGuide } from '../../../workout/holdGuide';
import { exerciseName, formatLoad } from '../../../workout/plan';
import { describeDepth, summarizeSet } from '../../../workout/setSummary';
import type { WorkoutPlan } from '../../../workout/types';
import type { VideoCount } from '../../../workout/videoCount';
import { formatClock, reviewVideo } from '../../../workout/videoReview';
import ClipPlayer from './ClipPlayer';
import RepetitionList from './RepetitionList';
import type { ReviewSelection } from './RepetitionList';

type Props = {
  plan: WorkoutPlan;
  count: VideoCount;
  duration: number;
  path: string;
  videoSize: { width: number; height: number };
  needsLogin: boolean;
  // 영상도 기록에 함께 저장할지입니다. 저장하면 기록 화면에서 반복별 구간을 다시 볼 수 있습니다.
  keepVideo: boolean;
  onKeepVideoChange: (keep: boolean) => void;
  onSave: () => void;
  onPickAnother: () => void;
  onClose: () => void;
};

// 영상 길이를 "1분 5초"처럼 보여 줍니다.
export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  return minutes ? `${minutes}분 ${total % 60}초` : `${total}초`;
}

// 끝까지 세지 못한 경우 무엇을 바꿔 찍으면 되는지 알립니다.
const unmeasuredTip = {
  front: '정면에서 양손을 머리 위로 올려도 손과 발이 모두 보이는 영상이 필요해요.',
  standing: '몸 옆면이 머리부터 발끝까지 보이고, 시작할 때 똑바로 서 있는 장면이 있어야 세요.',
  lying: '누운 몸과 팔이 보이고, 시작할 때 팔을 편 채 잠시 멈춘 장면이 있어야 세요.',
  floor: '바닥에 있는 몸의 옆면이 머리부터 발끝까지 보이고, 시작 자세로 잠시 멈춘 장면이 있어야 세요.',
};

export default function VideoResultView({
  plan, count, duration, path, videoSize, needsLogin, keepVideo, onKeepVideoChange, onSave, onPickAnother, onClose,
}: Props) {
  const { result, mainHoldReason } = count;
  const info = exerciseInfo[plan.exercise];
  const measured = result.count !== null;
  const review = useMemo(() => reviewVideo(count, duration), [count, duration]);
  const summary = useMemo(() => summarizeSet(result), [result]);
  // 처음에는 얕았던 첫 반복을 보여 주고, 없으면 영상 전체를 반복합니다.
  const [selection, setSelection] = useState<ReviewSelection>(
    review.firstConcern === null ? null : { kind: 'repetition', number: review.firstConcern },
  );
  const selectedRepetition = selection?.kind === 'repetition' ? review.repetitions[selection.number - 1] : undefined;
  const selectedHold = selection?.kind === 'hold' ? review.holds[selection.index] : undefined;
  const clip = selectedRepetition?.clip ?? selectedHold?.clip ?? null;
  const caption = selectedRepetition
    ? `${selectedRepetition.number}회차 ${formatClock(selectedRepetition.start)}${selectedRepetition.shallow ? ', 얕음' : ''}`
    : selectedHold ? `${selectedHold.label} ${formatClock(selectedHold.start)}` : '영상 전체';
  const hold = mainHoldReason ? holdGuide(mainHoldReason, false, info.cameraSetup) : null;
  const shallowCount = review.repetitions.filter(item => item.shallow).length;
  const hasDepth = summary.repetitions.length > 1;

  return (
    <StepScreen
      header={(
        <>
          <TopBar leading="close" onLeadingPress={onClose} />
          <ClipPlayer path={path} videoSize={videoSize} clip={clip} caption={caption} />
        </>
      )}
      // 위쪽 영상이 자리를 차지하므로 고정 버튼은 하나만 두고, 나머지 선택은 결과 맨 아래에 둡니다.
      footer={(
        <>
          {measured ? <Checkbox label="영상도 기록에 저장" checked={keepVideo} onChange={onKeepVideoChange} /> : null}
          {needsLogin && measured ? (
            <AppText variant="caption" color="textSecondary" center maxFontSizeMultiplier={maxTextScale.control}>저장하려면 로그인이 필요해요.</AppText>
          ) : null}
          {measured ? <Button label="기록 저장" onPress={onSave} /> : <Button label="다른 영상 고르기" onPress={onPickAnother} />}
        </>
      )}
    >
      <PageTitle
        title={measured ? `영상에서 ${formatCount(plan.exercise, result.count ?? 0)}${info.hold ? ' 버텼어요' : '를 셌어요'}` : info.hold ? '버틴 시간을 재지 못했어요' : '반복을 세지 못했어요'}
        caption={`${exerciseName(plan)}, 영상 ${formatDuration(duration)}`}
      />
      <Card>
        <StatRow items={[
          { label: '무게', value: plan.loadKg === null ? '미입력' : formatLoad(plan.loadKg) },
          { label: info.hold ? '버틴 시간' : '완료 반복', value: measured ? formatCount(plan.exercise, result.count ?? 0) : '-' },
          { label: hasDepth ? '얕은 반복' : '영상 길이', value: hasDepth ? `${shallowCount}회` : formatDuration(duration) },
        ]} />
      </Card>
      {!measured ? <NoticeCard title="이런 영상이 필요해요" description={unmeasuredTip[info.cameraSetup]} /> : null}
      {measured && hasDepth ? (
        <Card>
          <AppText variant="headline">반복별 깊이</AppText>
          <AppText variant="caption" color="textSecondary">첫 반복 = 100%. 막대를 누르면 그 반복을 다시 봐요.</AppText>
          <TrendChart
            kind="bar"
            values={summary.repetitions.map(item => Math.round(item.ratio * 100))}
            labels={summary.repetitions.map(item => `${item.number}회`)}
            format={value => `${value}%`}
            reference={100}
            warn={summary.repetitions.map(item => item.shallow || item.deep)}
            selected={selectedRepetition ? summary.repetitions.findIndex(item => item.number === selectedRepetition.number) : null}
            onSelect={index => setSelection({ kind: 'repetition', number: summary.repetitions[index].number })}
            accessibilityLabel={`반복별 깊이. ${describeDepth(summary)}`}
          />
          <AppText variant="callout">{describeDepth(summary)}</AppText>
        </Card>
      ) : null}
      {review.repetitions.length || review.holds.length ? (
        <Section title="다시 볼 구간">
          <ReviewTimeline
            duration={duration}
            repetitions={review.repetitions}
            holds={review.holds}
            selection={selection}
            onSelect={setSelection}
            accessibilityLabel={`영상 전체 구간. 반복 ${review.repetitions.length}회, 얕은 반복 ${shallowCount}회, 판정을 멈춘 구간 ${review.holds.length}개.`}
          />
          <RepetitionList
            repetitions={review.repetitions}
            holds={review.holds}
            selection={selection}
            onSelect={setSelection}
            angleLabel={info.angleLabel}
          />
          {selection ? <TextLink label="영상 전체 보기" onPress={() => setSelection(null)} /> : null}
        </Section>
      ) : null}
      {measured && hold ? <NoticeCard title="판정을 잠시 멈춘 구간이 있었어요" description={`${hold.title}. 이 구간의 반복은 빠졌을 수 있어요.`} /> : null}
      {info.countOnlyNotice ? (
        <NoticeCard title="횟수만 세고 자세는 판단하지 않아요" description="실제 횟수와 다르면 저장한 뒤 기록에서 확인해 주세요." />
      ) : null}
      {measured ? <Button label="다른 영상 고르기" kind="outline" onPress={onPickAnother} /> : null}
      <TextLink label={measured ? '저장하지 않고 닫기' : '카메라로 돌아가기'} onPress={onClose} />
    </StepScreen>
  );
}
