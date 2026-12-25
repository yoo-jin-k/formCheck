// 기록 하나에 딸린 영상의 목록, 재생, 내려받기, 삭제와 앨범 영상의 구간 정보 읽기를 맡습니다.
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';

import { deleteVideo, exportVideo, listVideos, playVideo, readAlbumReview } from '../../../modules/pose-camera';
import type { WorkoutVideo } from '../../../modules/pose-camera';
import { parseAlbumReview } from '../../workout/albumReview';
import type { AlbumReview } from '../../workout/albumReview';

function explainExport(error: unknown) {
  if ((error as { code?: string }).code === 'PHOTOS_DENIED') {
    Alert.alert('사진 권한이 필요해요', '설정에서 사진 추가를 허용하면 앨범에 저장할 수 있어요.', [
      { text: '닫기', style: 'cancel' },
      { text: '설정 열기', onPress: () => { Linking.openSettings(); } },
    ]);
    return;
  }
  Alert.alert('앨범에 저장하지 못했어요', '휴대폰의 남은 저장 공간을 확인하고 다시 시도해 주세요.');
}

// 앨범에서 불러와 센 영상은 이름이 album.으로 시작합니다(모듈의 VideoLibrary).
export function isAlbumVideo(video: WorkoutVideo): boolean {
  return video.name.startsWith('album.');
}

export function useVideos(recordId: string) {
  const [videos, setVideos] = useState<WorkoutVideo[]>([]);
  // 앨범에 저장하는 중인 영상입니다. 두 번 눌러 같은 영상이 겹쳐 저장되지 않게 합니다.
  const [exporting, setExporting] = useState<string | null>(null);

  // 앨범에서 불러와 센 영상의 반복별 구간입니다. 앨범 영상이 없거나 파일을 읽지 못하면 null입니다.
  const [albumReview, setAlbumReview] = useState<AlbumReview | null>(null);

  const reload = useCallback(() => Promise.all([
    listVideos(recordId).then(setVideos, () => setVideos([])),
    readAlbumReview(recordId).then(text => setAlbumReview(parseAlbumReview(text)), () => setAlbumReview(null)),
  ]), [recordId]);
  useEffect(() => { reload(); }, [reload]);

  function play(video: WorkoutVideo) {
    playVideo(recordId, video.name).catch(() => Alert.alert('영상을 열지 못했어요', '잠시 뒤 다시 시도해 주세요.'));
  }

  async function download(video: WorkoutVideo) {
    setExporting(video.name);
    try {
      await exportVideo(recordId, video.name);
      Alert.alert('앨범에 저장했어요', '사진 앱에서 볼 수 있어요.');
    } catch (error) {
      explainExport(error);
    } finally {
      setExporting(null);
    }
  }

  function remove(video: WorkoutVideo) {
    Alert.alert('이 영상을 삭제할까요?', '되돌릴 수 없어요. 운동 기록과 앨범에 저장한 영상은 그대로 남아요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          deleteVideo(recordId, video.name)
            .catch(() => Alert.alert('영상을 삭제하지 못했어요', '잠시 뒤 다시 시도해 주세요.'))
            .then(reload);
        },
      },
    ]);
  }

  return { videos, albumReview, exporting, play, download, remove };
}
