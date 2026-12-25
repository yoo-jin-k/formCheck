// 그래프 위에 한 줄로 보여 줄 변화 설명입니다. 비교할 기록이 모자라면 null입니다.
import type { ExerciseTrend } from '../../../workout/exerciseStats';
import type { MetricKey } from './metrics';

// hold는 반복 수 칸에 버틴 시간(초)이 들어 있는 운동(플랭크)입니다.
export function trendInsight(trend: ExerciseTrend, metric: MetricKey, periodLabel: string, hold = false): string | null {
  const { points } = trend;
  if (points.length < 2) return points.length ? '기록이 더 쌓이면 변화를 보여 드려요.' : null;
  if (metric === 'load') {
    if (trend.loadChangeKg === null) return null;
    if (trend.loadChangeKg === 0) return `${periodLabel} 동안 무게를 유지했어요.`;
    return `${periodLabel} 동안 최고 무게가 ${Math.abs(trend.loadChangeKg)}kg ${trend.loadChangeKg > 0 ? '늘었어요' : '줄었어요'}.`;
  }
  if (metric === 'depth') {
    if (trend.depthKeptPercent === null) return null;
    return `${periodLabel} 동안 반복의 ${trend.depthKeptPercent}%를 첫 반복과 비슷한 깊이로 마쳤어요.`;
  }
  if (metric === 'reps') return hold ? `${periodLabel} 동안 모두 ${trend.totalReps}초 버텼어요.` : `${periodLabel} 동안 모두 ${trend.totalReps}회 했어요.`;
  return null;
}
