// 세트 기록에서 화면에 보여 줄 값을 계산합니다. 모든 비교는 그 세트의 첫 반복이 기준입니다.
import type { SetEvent, SetResult } from './types';

// 실시간 안내(live-coach.js)와 같은 허용 범위입니다. 두 값이 다르면 운동 중 안내와 요약이 어긋나므로 테스트로 확인합니다.
export const depthTolerance = 0.2;

export type RepetitionDepth = { number: number; ratio: number; shallow: boolean; deep: boolean };

export type SetSummary = {
  repetitions: RepetitionDepth[];
  // 첫 반복과 비슷한 깊이로 마친 반복 수입니다.
  keptDepth: number;
  depthWarnings: number;
  // 마지막 반복과 첫 반복의 차이입니다. 비교할 반복이 없으면 null입니다.
  leanChange: number | null;
  ascentChangePercent: number | null;
};

export const ascentSeconds = (event: SetEvent): number | null => (event.peak === undefined ? null : event.end - event.peak);

export function summarizeSet(set: SetResult): SetSummary {
  const events = set.events.filter(event => event.kind === '완료 반복');
  const base = events[0]?.depth;
  const repetitions = events.flatMap((event, index) => {
    if (!base || event.depth === undefined) return [];
    const ratio = event.depth / base;
    return [{ number: index + 1, ratio, shallow: ratio < 1 - depthTolerance, deep: ratio > 1 + depthTolerance }];
  });
  const depthWarnings = repetitions.filter(item => item.shallow || item.deep).length;
  const first = events[0];
  const last = events.length > 1 ? events.at(-1) : undefined;
  const leanChange = last?.torsoLean !== undefined && first.torsoLean !== undefined
    ? Math.round(last.torsoLean - first.torsoLean) : null;
  const firstAscent = first && ascentSeconds(first);
  const lastAscent = last && ascentSeconds(last);
  const ascentChangePercent = firstAscent && lastAscent ? Math.round((lastAscent / firstAscent - 1) * 100) : null;
  return { repetitions, keptDepth: repetitions.length - depthWarnings, depthWarnings, leanChange, ascentChangePercent };
}

// 막대 그래프 아래 한 줄 설명입니다.
export function describeDepth({ repetitions }: SetSummary): string {
  const shallow = repetitions.filter(item => item.shallow).map(item => item.number);
  const deep = repetitions.filter(item => item.deep).map(item => item.number);
  if (shallow.length) return `${shallow.join(', ')}회차가 첫 반복보다 20% 넘게 얕았어요.`;
  if (deep.length) return `${deep.join(', ')}회차가 첫 반복보다 20% 넘게 깊었어요.`;
  return repetitions.length > 1 ? '첫 반복과 비슷한 깊이를 유지했어요.' : '첫 반복의 깊이를 기준으로 삼아요.';
}

export const formatLeanChange = (value: number | null) => (value === null ? '-' : `${value > 0 ? '+' : ''}${value}°`);

export function formatAscentChange(value: number | null): string {
  if (value === null) return '-';
  if (value === 0) return '변화 없음';
  return `${Math.abs(value)}% ${value > 0 ? '느려짐' : '빨라짐'}`;
}

export const totalRepetitions = (sets: SetResult[]) => sets.reduce((sum, set) => sum + (set.count ?? 0), 0);

// 운동 전체에서 다음에 신경 쓸 점 하나만 고릅니다. 특별한 변화가 없으면 null입니다.
export function workoutTip(sets: SetResult[]): { title: string; description: string } | null {
  if (sets.some(set => set.count === null || set.manual)) {
    return { title: '인식하지 못한 세트가 있어요.', description: '다음엔 시작 전에 몸이 잘 보이는지 먼저 확인해 보세요.' };
  }
  const index = sets.findIndex(set => summarizeSet(set).repetitions.some(item => item.shallow));
  if (index >= 0) {
    return { title: `${index + 1}세트에서 깊이가 얕아졌어요.`, description: '다음엔 같은 무게로 깊이를 먼저 맞춰 보세요.' };
  }
  return null;
}
