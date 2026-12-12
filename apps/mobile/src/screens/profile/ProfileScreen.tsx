// 내 정보 화면입니다. 로그인과 설정은 해당 기능을 만들 때 더합니다.
import { useNavigation } from '@react-navigation/native';

import { PageTitle, Screen, Section } from '../../components/layout';
import { EmptyState, ListRow } from '../../components/ui';

export default function ProfileScreen() {
  const navigation = useNavigation();
  return (
    <Screen>
      <PageTitle title="내 정보" />
      <EmptyState icon="user" title="로그인은 준비 중이에요" description="로그인하지 않아도 운동할 수 있어요." />
      {__DEV__ ? (
        <Section title="개발용">
          <ListRow title="관절 인식 시험" caption="인식 속도와 처리 시간을 봐요" onPress={() => navigation.navigate('PoseCheck')} />
          <ListRow title="공통 부품 보기" onPress={() => navigation.navigate('ComponentCatalog')} last />
        </Section>
      ) : null}
    </Screen>
  );
}
