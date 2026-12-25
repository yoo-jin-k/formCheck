// 저장한 운동 하나의 결과와 영상을 보여 줍니다. 날짜와 무게 수정, 기록 삭제는 이후에 더합니다.
// 반복 시각을 아는 영상(앨범에서 불러와 센 영상, 시작 시각을 남긴 실시간 운동 영상)은 위쪽에 고정해 재생하고,
// 영상 전체 막대와 목록에서 반복, 얕은 반복, 판정을 멈춘 구간을 누르면 그 구간만 반복 재생합니다(웹 영상 분석과 같은 방식).
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { exerciseLabel } from '@formcheck/core/workout-records.js';

import ReviewTimeline from '../../components/charts/ReviewTimeline';
import { PageTitle, Section, StepScreen, TopBar } from '../../components/layout';
import SetResultRow from '../../components/SetResultRow';
import { AppText, Card, EmptyState, ListRow, StatRow, TextLink } from '../../components/ui';
import type { RootScreenProps } from '../../navigation/types';
import { findRecord } from '../../storage/workouts';
import { formatKoreanDate, parseDay } from '../../utils/dates';
import { countUnit, exerciseInfo, formatCount } from '../../workout/exerciseInfo';
import { formatLoad } from '../../workout/plan';
import { reviewableVideos } from '../../workout/recordReviews';
import { totalRepetitions } from '../../workout/setSummary';
import type { ExerciseKey } from '../../workout/types';
import { formatClock } from '../../workout/videoReview';
import ClipPlayer from '../workout/video/ClipPlayer';
import RepetitionList from '../workout/video/RepetitionList';
import type { ReviewSelection } from '../workout/video/RepetitionList';
import { useVideos } from './useVideos';
import VideoCard from './VideoCard';

export default function RecordDetailScreen({ navigation, route }: RootScreenProps<'RecordDetail'>) {
  const [record] = useState(() => findRecord(route.params.id));
  const { videos, albumReview, exporting, play, download, remove } = useVideos(route.params.id);
  const reviewable = useMemo(() => reviewableVideos(record?.sets ?? [], videos, albumReview), [record, videos, albumReview]);
  // 위쪽에서 재생할 영상의 이름입니다. 고르기 전이면 얕은 반복이 있는 첫 영상, 없으면 첫 영상입니다.
  const [chosen, setChosen] = useState<string | null>(null);
  const current = reviewable.find(item => item.video.name === chosen)
    ?? reviewable.find(item => item.review.firstConcern !== null) ?? reviewable[0] ?? null;
  const [selection, setSelection] = useState<ReviewSelection>(null);
  // 영상이 바뀌면 그 영상에서 얕았던 첫 반복부터 보여 줍니다(앨범 영상 결과 화면과 같음).
  const currentName = current?.video.name ?? null;
  const firstConcern = current?.review.firstConcern ?? null;
  useEffect(() => {
    setSelection(firstConcern === null ? null : { kind: 'repetition', number: firstConcern });
  }, [currentName, firstConcern]);

  const review = current?.review;
  const selectedRepetition = selection?.kind === 'repetition' ? review?.repetitions.find(item => item.number === selection.number) : undefined;
  const selectedHold = selection?.kind === 'hold' ? review?.holds[selection.index] : undefined;
  const caption = selectedRepetition
    ? `${selectedRepetition.number}회차 ${formatClock(selectedRepetition.start)}${selectedRepetition.shallow ? ', 얕음' : ''}`
    : selectedHold ? `${selectedHold.label} ${formatClock(selectedHold.start)}` : '영상 전체';
  const topBar = <TopBar title="운동 기록" onLeadingPress={navigation.goBack} />;
  const header = current ? (
    <>
      {topBar}
      <ClipPlayer
        path={current.video.path}
        videoSize={current.size}
        clip={selectedRepetition?.clip ?? selectedHold?.clip ?? null}
        caption={reviewable.length > 1 ? `${current.title}, ${caption}` : caption}
      />
    </>
  ) : topBar;
  // 종목 코드가 없는 예전 기록은 각도 이름을 모르므로 "각도"로 씁니다.
  const angleLabel = record?.exerciseKey && record.exerciseKey in exerciseInfo
    ? exerciseInfo[record.exerciseKey as ExerciseKey].angleLabel : '각도';
  if (!record) {
    return <StepScreen header={topBar}><EmptyState icon="chart" title="기록을 찾을 수 없어요" description="이미 삭제된 기록일 수 있어요." /></StepScreen>;
  }
  const { sets } = record;
  const load = sets[0]?.loadKg;
  return (
    <StepScreen header={header}>
      <PageTitle title={exerciseLabel(record.exercise)} caption={formatKoreanDate(parseDay(record.day))} />
      <Card>
        <StatRow items={[
          { label: '무게', value: load == null ? '미입력' : formatLoad(load) },
          { label: '세트', value: `${sets.length}세트` },
          { label: countUnit(record.exerciseKey) === '초' ? '버틴 시간' : '완료 반복', value: formatCount(record.exerciseKey, totalRepetitions(sets)) },
        ]} />
      </Card>
      <ListRow
        icon="chart"
        title="이 종목 그래프로 보기"
        caption="무게, 반복 수, 깊이 변화를 날짜별로 봐요"
        onPress={() => navigation.navigate('ExerciseStats', { exercise: exerciseLabel(record.exercise) })}
        last
      />
      {current && review ? (
        <Section title="다시 볼 구간">
          {reviewable.length > 1 ? <AppText variant="caption" color="textSecondary">{current.title}. 다른 영상은 아래 운동 영상에서 골라요.</AppText> : null}
          <ReviewTimeline
            duration={current.video.seconds}
            repetitions={review.repetitions}
            holds={review.holds}
            selection={selection}
            onSelect={setSelection}
            accessibilityLabel={`영상 전체 구간. 반복 ${review.repetitions.length}회, 얕은 반복 ${review.repetitions.filter(item => item.shallow).length}회, 판정을 멈춘 구간 ${review.holds.length}개.`}
          />
          <RepetitionList
            repetitions={review.repetitions}
            holds={review.holds}
            selection={selection}
            onSelect={setSelection}
            angleLabel={angleLabel}
          />
          {selection ? <TextLink label="영상 전체 보기" onPress={() => setSelection(null)} /> : null}
        </Section>
      ) : null}
      {videos.length ? (
        <Section title="운동 영상">
          {videos.map(video => (
            <VideoCard
              key={video.name}
              video={video}
              exporting={exporting === video.name}
              // 구간을 아는 영상은 위쪽 재생 영역에서 보고, 모르는 영상(예전 영상)은 전체 화면으로 재생합니다.
              reviewing={current?.video.name === video.name}
              onPlay={() => (reviewable.some(item => item.video.name === video.name) ? setChosen(video.name) : play(video))}
              onDownload={() => download(video)}
              onDelete={() => remove(video)}
            />
          ))}
        </Section>
      ) : null}
      <Section title="세트별 결과">
        <View>
          {sets.map((set, index) => <SetResultRow key={index} number={index + 1} set={set} last={index === sets.length - 1} exercise={record.exerciseKey} />)}
        </View>
      </Section>
    </StepScreen>
  );
}
