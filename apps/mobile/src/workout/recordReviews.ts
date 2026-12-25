// 기록에 딸린 영상마다 다시 볼 구간(반복, 얕은 반복, 판정을 멈춘 구간)을 영상 시각으로 맞춰 돌려줍니다.
// 앨범 영상은 저장할 때 만든 구간 정보를, 실시간 운동 영상은 기록의 세트 결과와 영상 옆에 저장한 offset을 씁니다.
// 화면에 의존하지 않아 Node 테스트로 확인합니다.
import type { WorkoutVideo } from '../../modules/pose-camera';
import type { AlbumReview } from './albumReview';
import type { SetResult } from './types';
import { reviewRecording } from './videoReview';
import type { VideoReview } from './videoReview';

export type ReviewableVideo = {
  video: WorkoutVideo;
  review: VideoReview;
  // 재생 영역의 비율에 씁니다.
  size: { width: number; height: number };
  title: string;
};

// 크기를 읽지 못한 실시간 녹화 영상은 세로 카메라 영상(720x1280)으로 봅니다.
const portrait = { width: 720, height: 1280 };

export function reviewableVideos(sets: SetResult[], videos: WorkoutVideo[], album: AlbumReview | null): ReviewableVideo[] {
  const list: ReviewableVideo[] = [];
  // 한 세트를 멈췄다 이어 찍어 영상이 여럿이면 제목에 순서를 붙입니다.
  const perSet = new Map<number, number>();
  for (const video of videos) if (video.set > 0) perSet.set(video.set, (perSet.get(video.set) ?? 0) + 1);
  const seen = new Map<number, number>();
  for (const video of videos) {
    if (video.name.startsWith('album.')) {
      if (album) list.push({ video, review: album, size: album.videoSize, title: '앨범에서 불러온 영상' });
      continue;
    }
    const set = sets[video.set - 1];
    if (video.offset === null || !set || !(video.seconds > 0)) continue;
    const review = reviewRecording(set, video.offset, video.seconds);
    const order = (seen.get(video.set) ?? 0) + 1;
    seen.set(video.set, order);
    if (!review.repetitions.length && !review.holds.length) continue;
    const size = video.width > 0 && video.height > 0 ? { width: video.width, height: video.height } : portrait;
    const title = (perSet.get(video.set) ?? 1) > 1 ? `${video.set}세트 영상 ${order}` : `${video.set}세트 영상`;
    list.push({ video, review, size, title });
  }
  return list;
}
