// 운동 카메라 화면에서 "앨범 영상으로 세기"를 누르면 열립니다. 고른 영상으로 반복을 세고 기록으로 저장합니다.
import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { keepPickedVideo } from '../../../../modules/pose-camera';
import { useUser } from '../../../auth/api';
import type { RootScreenProps } from '../../../navigation/types';
import { saveRecord } from '../../../storage/workouts';
import { colors } from '../../../theme';
import { toAlbumReview } from '../../../workout/albumReview';
import { reviewVideo } from '../../../workout/videoReview';
import VideoFailureView from './VideoFailureView';
import VideoProgressView from './VideoProgressView';
import VideoResultView from './VideoResultView';
import { useVideoAnalysis } from './useVideoAnalysis';

export default function VideoAnalysisScreen({ navigation, route }: RootScreenProps<'VideoAnalysis'>) {
  const { plan, keepOnPhone } = route.params;
  const user = useUser();
  const focused = useIsFocused();
  const back = useCallback(() => navigation.goBack(), [navigation]);
  const { step, pick, cancel } = useVideoAnalysis(plan, back);
  // 같은 결과를 두 번 저장하지 않게 저장한 기록 번호를 기억합니다. 다른 영상을 고르면 비웁니다.
  const savedId = useRef<string | null>(null);
  const waitingSave = useRef(false);
  // 영상도 기록에 함께 둘지입니다. 사진 앱에서 원본을 지워도 기록에서 반복별로 다시 볼 수 있게 기본으로 켭니다.
  const [keepVideo, setKeepVideo] = useState(true);
  // 영상을 옮기는 동안 저장 버튼을 다시 눌러도 두 번 옮기지 않게 합니다.
  const storing = useRef(false);
  const videoKept = useRef(false);

  function pickAnother() {
    savedId.current = null;
    videoKept.current = false;
    pick();
  }

  const openRecords = () => navigation.popTo('Tabs', { screen: 'Records' });

  async function store() {
    if (step.kind !== 'done' || storing.current) return;
    storing.current = true;
    try {
      let id: string;
      try {
        id = savedId.current ??= saveRecord(plan, [step.count.result], '영상 분석').id;
      } catch {
        Alert.alert('저장하지 못했어요', '휴대폰의 남은 저장 공간을 확인하고 다시 시도해 주세요.');
        return;
      }
      if (keepVideo && !videoKept.current) {
        // 임시 복사본을 기록 폴더로 옮깁니다. 실패해도 기록은 이미 저장됐으므로 알리고 기록 화면으로 갑니다.
        try {
          const review = toAlbumReview(reviewVideo(step.count, step.duration), step.duration, step.size);
          await keepPickedVideo(step.path, id, review);
          videoKept.current = true;
        } catch {
          Alert.alert('영상은 저장하지 못했어요', '운동 기록은 저장했어요. 휴대폰의 남은 저장 공간을 확인해 주세요.', [
            { text: '확인', onPress: openRecords },
          ]);
          return;
        }
      }
      openRecords();
    } finally {
      storing.current = false;
    }
  }

  // 기록은 로그인해야 저장합니다(실시간 운동과 같음). 로그인 화면에서 돌아오면 아래 효과가 이어서 저장합니다.
  function save() {
    if (user || keepOnPhone || savedId.current) return store();
    waitingSave.current = true;
    navigation.navigate('Login', { workout: { plan, video: true } });
  }

  useEffect(() => {
    if (!focused || !waitingSave.current || !(user || keepOnPhone)) return;
    waitingSave.current = false;
    store();
    // 로그인 결과가 바뀔 때만 이어서 저장합니다.
  }, [focused, user, keepOnPhone]);

  function stop() {
    Alert.alert('분석을 멈출까요?', '지금까지 본 부분은 저장하지 않아요.', [
      { text: '계속 분석하기', style: 'cancel' },
      { text: '멈추기', style: 'destructive', onPress: cancel },
    ]);
  }

  if (step.kind === 'picking') return <View style={styles.blank} />;
  if (step.kind === 'analyzing') return <VideoProgressView ratio={step.ratio} onStop={stop} />;
  if (step.kind === 'failed') return <VideoFailureView message={step.message} onPickAnother={pickAnother} onClose={back} />;
  return (
    <VideoResultView
      plan={plan}
      count={step.count}
      duration={step.duration}
      path={step.path}
      videoSize={step.size}
      needsLogin={!user && !keepOnPhone}
      keepVideo={keepVideo}
      onKeepVideoChange={setKeepVideo}
      onSave={save}
      onPickAnother={pickAnother}
      onClose={back}
    />
  );
}

const styles = StyleSheet.create({ blank: { flex: 1, backgroundColor: colors.background } });
