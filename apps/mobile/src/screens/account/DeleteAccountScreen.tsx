// 회원 탈퇴 화면입니다. 지워지는 것과 남는 것을 먼저 알리고, 비밀번호와 마지막 확인을 거쳐야 지웁니다.
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { describeAuthError } from '../../auth/rules';
import { PageTitle, Section, StepScreen, TopBar } from '../../components/layout';
import { AppText, Button, Checkbox, TextField } from '../../components/ui';
import type { RootScreenProps } from '../../navigation/types';
import { deleteAccount } from '../../storage/sync';
import { spacing } from '../../theme';
import AuthFailure from '../auth/AuthFailure';

const removed = [
  '계정과 서버에 저장한 운동 기록, 루틴, 설정',
  '이 휴대폰에 있는 이 계정의 기록(아직 보내지 못한 기록 포함)',
];
const kept = ['사진 앱에 내려받은 운동 영상', '로그인하지 않고 저장한 기록'];

export default function DeleteAccountScreen({ navigation }: RootScreenProps<'DeleteAccount'>) {
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<{ message: string; unreachable: boolean } | null>(null);
  const ready = password.length > 0 && understood && !submitting;

  async function remove() {
    setSubmitting(true);
    setFailure(null);
    try {
      await deleteAccount(password);
      if (navigation.isFocused()) navigation.goBack();
      Alert.alert('탈퇴했어요', '계정과 기록을 지웠어요. 그동안 이용해 주셔서 고마워요.', [{ text: '확인' }]);
    } catch (error) {
      setFailure(describeAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  // 되돌릴 수 없으므로 버튼을 누른 뒤 한 번 더 묻습니다.
  function confirm() {
    if (!ready) return;
    Alert.alert('정말 탈퇴할까요?', '지운 계정과 기록은 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      { text: '탈퇴', style: 'destructive', onPress: remove },
    ]);
  }

  return (
    <StepScreen
      scrollTopOn={failure}
      header={<TopBar leading="back" onLeadingPress={navigation.goBack} />}
      footer={<Button label={submitting ? '지우는 중' : '탈퇴하기'} onPress={confirm} disabled={!ready} />}
    >
      <PageTitle title="회원 탈퇴" caption="탈퇴하면 바로 지워지고 되돌릴 수 없어요." />
      <AuthFailure failure={failure} />
      <Section title="지워지는 것">
        <Bullets items={removed} />
      </Section>
      <Section title="남는 것">
        <Bullets items={kept} />
      </Section>
      <TextField
        label="비밀번호" helper="본인인지 확인하려고 한 번 더 받아요" value={password} onChangeText={setPassword}
        secureTextEntry autoCapitalize="none" textContentType="password" autoComplete="current-password"
        returnKeyType="done" maxLength={128} onSubmitEditing={confirm}
      />
      <Checkbox label="지워지는 내용을 확인했어요" checked={understood} onChange={setUnderstood} />
    </StepScreen>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={styles.list}>
      {items.map(item => <AppText key={item} color="textSecondary">{`- ${item}`}</AppText>)}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.xs } });
