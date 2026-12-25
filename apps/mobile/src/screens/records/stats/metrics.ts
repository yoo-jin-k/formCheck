// 종목 분석 화면에서 고를 수 있는 값입니다. 값마다 그래프 모양과 단위가 다릅니다.
import type { WorkoutPoint } from '../../../workout/exerciseStats';

export type MetricKey = 'load' | 'reps' | 'volume' | 'depth';

export type Metric = {
  key: MetricKey;
  label: string;
  // 무게와 깊이처럼 이어지는 변화는 선, 반복 수와 볼륨처럼 쌓인 양은 막대입니다.
  kind: 'line' | 'bar';
  read: (point: WorkoutPoint) => number | null;
  format: (value: number) => string;
  description: string;
};

const kg = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)}kg`;

export const metrics: readonly Metric[] = [
  { key: 'load', label: '무게', kind: 'line', read: point => point.topLoadKg, format: kg, description: '그날 가장 무거웠던 세트의 무게예요.' },
  { key: 'reps', label: '반복 수', kind: 'bar', read: point => point.reps, format: value => `${value}회`, description: '그날 모든 세트의 반복을 더했어요. 세지 못한 세트는 빠져요.' },
  { key: 'volume', label: '볼륨', kind: 'bar', read: point => point.volumeKg, format: value => (value >= 10000 ? `${(value / 1000).toFixed(1)}t` : `${Math.round(value)}kg`), description: '무게 x 반복을 모든 세트에서 더한 운동량이에요.' },
  { key: 'depth', label: '깊이 유지', kind: 'line', read: point => point.depthKeptPercent, format: value => `${value}%`, description: '첫 반복과 비슷한 깊이로 마친 반복의 비율이에요.' },
];

// 플랭크처럼 버틴 시간을 재는 운동은 반복 수 칸에 초가 들어 있으므로 이름과 단위를 바꿉니다.
const holdMetric = (metric: Metric): Metric => (metric.key === 'reps'
  ? { ...metric, label: '버틴 시간', format: value => `${value}초`, description: '그날 모든 세트에서 곧게 버틴 시간을 더했어요. 재지 못한 세트는 빠져요.' }
  : metric);

// 기간 안에 값이 하나라도 있는 항목만 고를 수 있게 합니다. 맨몸 운동에는 무게와 볼륨이 없습니다.
export function availableMetrics(points: WorkoutPoint[], hold = false): Metric[] {
  return metrics.filter(metric => points.some(point => metric.read(point) !== null)).map(metric => (hold ? holdMetric(metric) : metric));
}
