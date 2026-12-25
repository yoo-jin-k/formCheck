// 내 정보 화면입니다. 로그인 상태와 보내지 못한 기록, 계정 관리(비밀번호, 다른 기기 로그아웃, 탈퇴)를 보여 줍니다.
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Alert } from 'react-native';

import { api, useUser } from '../../auth/api';
import { describeAuthError } from '../../auth/rules';
import { PageTitle, Screen, Section } from '../../components/layout';
import { Button, EmptyState, ListRow, TextLink } from '../../components/ui';
import { signOut } from '../../storage/sync';
import { useUnsentCounts } from '../../storage/useRecords';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const user = useUser();
  const { pending } = useUnsentCounts();
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    await signOut();
    setLeaving(false);
  }

  function confirmLeave() {
    const description = pending
      ? `아직 보내지 못한 기록 ${pending}개는 휴대폰에 남고, 다시 로그인하면 보내요.`
      : '기록은 계정에 남아 있어서 다시 로그인하면 볼 수 있어요.';
    Alert.alert('로그아웃할까요?', description, [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: leave },
    ]);
  }

  async function endOthers() {
    try {
      await api.logoutOthers();
      Alert.alert('다른 기기에서 로그아웃했어요', '이 휴대폰의 로그인은 그대로예요. 다른 기기는 길어도 15분 안에 끊겨요.', [{ text: '확인' }]);
    } catch (error) {
      Alert.alert('로그아웃하지 못했어요', describeAuthError(error).message, [{ text: '확인' }]);
    }
  }

  function confirmEndOthers() {
    Alert.alert('다른 기기에서 로그아웃할까요?', '휴대폰을 잃어버렸거나 다른 사람이 쓴 것 같을 때 써요. 이 휴대폰은 로그인을 유지해요.', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: endOthers },
    ]);
  }

  return (
    <Screen>
      <PageTitle title="내 정보" />
      {user ? (
        <>
          <Section title="계정">
            <ListRow title="아이디" value={user.username} />
            <ListRow title="아직 보내지 못한 기록" value={`${pending}개`} last />
            <Button size="M" kind="outline" label={leaving ? '로그아웃하는 중' : '로그아웃'} disabled={leaving} onPress={confirmLeave} />
          </Section>
          <Section title="보안">
            <ListRow title="비밀번호 바꾸기" icon="lock" onPress={() => navigation.navigate('ChangePassword')} />
            <ListRow
              title="다른 기기에서 로그아웃" caption="이 휴대폰만 로그인을 남겨요" icon="phone"
              onPress={confirmEndOthers} last
            />
          </Section>
          <TextLink label="회원 탈퇴" onPress={() => navigation.navigate('DeleteAccount')} />
        </>
      ) : (
        <EmptyState
          icon="user"
          title="로그인하지 않았어요"
          description="운동은 로그인 없이 할 수 있고, 기록을 저장하려면 로그인이 필요해요."
          action={{ label: '로그인', onPress: () => navigation.navigate('Login') }}
        />
      )}
      {__DEV__ ? (
        <Section title="개발용">
          <ListRow title="관절 인식 시험" caption="인식 속도와 처리 시간을 봐요" onPress={() => navigation.navigate('PoseCheck')} />
          <ListRow title="공통 부품 보기" onPress={() => navigation.navigate('ComponentCatalog')} last />
        </Section>
      ) : null}
    </Screen>
  );
}
