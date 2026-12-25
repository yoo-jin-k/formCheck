// 앨범 영상으로 센 결과를 반복(회차)별로 나눠, 어느 반복이 첫 반복보다 얕았는지와 영상의 어느 구간인지 알려 줍니다.
// 시각은 모두 영상 시작부터의 초입니다. 화면에 의존하지 않아 Node 테스트로 확인합니다.
import { holdReasonLabel } from '@formcheck/core/hold-reasons.js';

import { summarizeSet } from './setSummary';
import type { SetResult } from './types';
import type { VideoCount } from './videoCount';

// 반복 하나를 다시 볼 때 앞뒤로 더 보여 줄 시간(초)입니다. 내려가기 직전과 다 일어선 뒤까지 보이게 합니다.
const clipPadding = 0.5;

export type ReviewRepetition = {
  number: number;
  start: number;
  end: number;
  // 다시 볼 구간입니다. 영상 처음과 끝을 넘지 않습니다.
  clip: { start: number; end: number };
  // 가장 많이 굽힌 순간의 관절 각도(도)입니다. 재지 못했으면 null입니다.
  angle: number | null;
  // 첫 반복 깊이 대비 비율입니다. 횟수만 세는 운동이나 깊이를 못 잰 반복은 null입니다.
  depthRatio: number | null;
  shallow: boolean;
  deep: boolean;
};

export type ReviewHold = { start: number; end: number; clip: { start: number; end: number }; label: string };

export type VideoReview = {
  repetitions: ReviewRepetition[];
  // 판정이 멈춘 구간입니다. 0.5초보다 짧은 구간은 화면에서 의미가 없어 뺍니다.
  holds: ReviewHold[];
  // 처음 보여 줄 반복 번호입니다. 얕은 반복이 있으면 그중 첫 번째, 없으면 null(영상 전체)입니다.
  firstConcern: number | null;
};

// offset을 더하면 영상 시각이 됩니다. 앨범 영상은 첫 프레임 시각, 실시간 녹화는 판정 시작 시각에서 영상 시작 시각을 뺀 값입니다.
export function reviewVideo(count: Pick<VideoCount, 'result' | 'offset'>, duration: number): VideoReview {
  const { result, offset } = count;
  const clip = (start: number, end: number) => ({
    start: Math.max(0, start - clipPadding), end: Math.min(duration, end + clipPadding),
  });
  const depths = new Map(summarizeSet(result).repetitions.map(item => [item.number, item]));
  const repetitions = result.events.filter(event => event.kind === '완료 반복').map((event, index) => {
    const number = index + 1;
    const depth = depths.get(number);
    const start = event.start + offset;
    const end = event.end + offset;
    return {
      number, start, end, clip: clip(start, end),
      angle: event.angle ?? null,
      depthRatio: depth?.ratio ?? null,
      shallow: depth?.shallow ?? false,
      deep: depth?.deep ?? false,
    };
  });
  const holds = result.events
    .filter(event => event.kind === '판단 보류' && event.end - event.start >= 0.5)
    .map(event => {
      const start = event.start + offset;
      const end = event.end + offset;
      return { start, end, clip: clip(start, end), label: holdReasonLabel(event.message) || '판정을 멈춘 구간' };
    });
  return { repetitions, holds, firstConcern: repetitions.find(item => item.shallow)?.number ?? null };
}

// 실시간 운동 중 녹화한 영상 하나에 담긴 반복과 판정을 멈춘 구간입니다.
// offset은 영상 옆 파일에 저장한 값(판정 시각 - 영상 시각)입니다. 세트를 멈췄다 이어 찍으면 영상이 나뉘므로,
// 이 영상 안에 걸친 구간만 남기고 반복 번호는 세트 전체 기준을 그대로 씁니다.
export function reviewRecording(set: SetResult, offset: number, duration: number): VideoReview {
  const review = reviewVideo({ result: set, offset: -offset }, duration);
  const inside = (item: { start: number; end: number }) => item.end > 0 && item.start < duration;
  const repetitions = review.repetitions.filter(inside);
  return {
    repetitions,
    holds: review.holds.filter(inside),
    firstConcern: repetitions.find(item => item.shallow)?.number ?? null,
  };
}

// 영상 시각을 "1:05"처럼 보여 줍니다.
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
