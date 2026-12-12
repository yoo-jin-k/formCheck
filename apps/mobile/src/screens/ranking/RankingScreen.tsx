// 랭킹 화면입니다. 랭킹 기능이 만들어지기 전까지는 준비 중임을 알립니다.
import { PageTitle, Screen } from '../../components/layout';
import { EmptyState } from '../../components/ui';

export default function RankingScreen() {
  return (
    <Screen>
      <PageTitle title="3대 랭킹" />
      <EmptyState icon="trophy" title="랭킹은 준비 중이에요" description="스쿼트, 벤치프레스, 데드리프트 기록을 겨룰 수 있어요." />
    </Screen>
  );
}
