// 앨범 영상을 기록에 함께 저장할 때, 기록 화면에서 반복별 구간을 다시 볼 수 있도록 구간 정보를 파일로 남깁니다.
// 파일은 영상 옆(workout-videos/<기록 ID>/album.json)에 두고 서버로 보내지 않습니다.
// 시각은 모두 영상 시작부터의 초입니다. 화면에 의존하지 않아 Node 테스트로 확인합니다.
import type { ReviewHold, ReviewRepetition, VideoReview } from './videoReview';

// 파일 형식이 바뀌면 올립니다. 모르는 판의 파일은 읽지 않고 영상만 보여 줍니다.
const formatVersion = 1;
// 3분 영상에서 반복이나 멈춘 구간이 이보다 많을 수는 없어, 망가진 파일을 걸러 내는 상한으로 씁니다.
const maxItems = 500;

export type AlbumReview = VideoReview & {
  duration: number;
  // 영상을 바로 세운 뒤의 크기(픽셀)입니다. 재생 영역을 같은 비율로 그리는 데 씁니다.
  videoSize: { width: number; height: number };
};

export function toAlbumReview(review: VideoReview, duration: number, videoSize: { width: number; height: number }): string {
  return JSON.stringify({ version: formatVersion, duration, videoSize, ...review });
}

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isNullableNumber = (value: unknown) => value === null || (typeof value === 'number' && Number.isFinite(value));
const isClip = (value: unknown): value is { start: number; end: number } => {
  const clip = value as { start?: unknown; end?: unknown } | null;
  return Boolean(clip) && isTime(clip?.start) && isTime(clip?.end);
};

function isRepetition(value: unknown): value is ReviewRepetition {
  const item = value as Record<string, unknown> | null;
  return Boolean(item) && Number.isInteger(item?.number) && isTime(item?.start) && isTime(item?.end) && isClip(item?.clip)
    && isNullableNumber(item?.angle) && isNullableNumber(item?.depthRatio)
    && typeof item?.shallow === 'boolean' && typeof item?.deep === 'boolean';
}

function isHold(value: unknown): value is ReviewHold {
  const item = value as Record<string, unknown> | null;
  return Boolean(item) && isTime(item?.start) && isTime(item?.end) && isClip(item?.clip) && typeof item?.label === 'string';
}

// 파일 내용을 확인해 돌려줍니다. 형식이 맞지 않으면 null이고, 화면은 구간 목록 없이 영상만 보여 줍니다.
export function parseAlbumReview(text: string | null): AlbumReview | null {
  if (!text) return null;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || data.version !== formatVersion || !isTime(data.duration)) return null;
  const size = data.videoSize as { width?: unknown; height?: unknown } | undefined;
  if (!size || !isTime(size.width) || !isTime(size.height) || !size.width || !size.height) return null;
  const { repetitions, holds, firstConcern } = data;
  if (!Array.isArray(repetitions) || repetitions.length > maxItems || !repetitions.every(isRepetition)) return null;
  if (!Array.isArray(holds) || holds.length > maxItems || !holds.every(isHold)) return null;
  const concern = typeof firstConcern === 'number' && repetitions.some(item => item.number === firstConcern) ? firstConcern : null;
  return {
    duration: data.duration,
    videoSize: { width: size.width, height: size.height },
    repetitions,
    holds,
    firstConcern: concern,
  };
}
