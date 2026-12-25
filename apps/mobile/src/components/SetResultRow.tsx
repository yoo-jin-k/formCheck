// 세트 하나의 결과 한 줄입니다.
import { Badge, ListRow } from './ui';
import { formatCount } from '../workout/exerciseInfo';
import { summarizeSet } from '../workout/setSummary';
import type { SetResult } from '../workout/types';

// exercise는 종목 코드입니다. 플랭크처럼 버틴 시간을 재는 운동은 초로 씁니다. 코드가 없는 예전 기록은 반복 수로 봅니다.
type Props = { number: number; set: SetResult; last: boolean; exercise?: string };

export default function SetResultRow({ number, set, last, exercise }: Props) {
  const summary = summarizeSet(set);
  const measured = summary.repetitions.length > 0;
  const count = set.count === null ? '' : formatCount(exercise, set.count);
  const caption = set.count === null ? '측정하지 못했어요'
    : measured ? `${count}, 깊이 유지 ${summary.keptDepth}회` : count;
  const badge = <SetBadge set={set} warnings={summary.depthWarnings} measured={measured} />;
  return <ListRow title={`${number}세트`} caption={caption} trailing={badge} last={last} />;
}

function SetBadge({ set, warnings, measured }: { set: SetResult; warnings: number; measured: boolean }) {
  if (set.manual) return <Badge label="직접 입력" />;
  if (set.count === null) return <Badge label="측정 못 함" />;
  if (warnings) return <Badge label={`깊이 경고 ${warnings}`} kind="warn" />;
  return measured ? <Badge label="양호" kind="soft" /> : null;
}
