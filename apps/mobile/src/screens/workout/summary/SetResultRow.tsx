// 세트 하나의 결과 한 줄입니다.
import { Badge, ListRow } from '../../../components/ui';
import { summarizeSet } from '../../../workout/setSummary';
import type { SetResult } from '../../../workout/types';

export default function SetResultRow({ number, set, last }: { number: number; set: SetResult; last: boolean }) {
  const summary = summarizeSet(set);
  const measured = summary.repetitions.length > 0;
  const caption = set.count === null ? '측정하지 못했어요'
    : measured ? `${set.count}회, 깊이 유지 ${summary.keptDepth}회` : `${set.count}회`;
  const badge = <SetBadge set={set} warnings={summary.depthWarnings} measured={measured} />;
  return <ListRow title={`${number}세트`} caption={caption} trailing={badge} last={last} />;
}

function SetBadge({ set, warnings, measured }: { set: SetResult; warnings: number; measured: boolean }) {
  if (set.manual) return <Badge label="직접 입력" />;
  if (set.count === null) return <Badge label="측정 못 함" />;
  if (warnings) return <Badge label={`깊이 경고 ${warnings}`} kind="warn" />;
  return measured ? <Badge label="양호" kind="soft" /> : null;
}
