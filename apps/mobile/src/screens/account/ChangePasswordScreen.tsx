// 비밀번호 바꾸기 화면입니다. 지금 비밀번호를 확인하고, 바꾸면 다른 기기의 로그인이 모두 끊깁니다.
import { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { api, useUser } from '../../auth/api';
import { newPasswordError } from '../../auth/rules';
import { PageTitle, StepScreen, TopBar } from '../../components/layout';
import { Button, NoticeCard, TextField } from '../../components/ui';
import type { TextFieldRef } from '../../components/ui/TextField';
import type { RootScreenProps } from '../../navigation/types';
import { spacing } from '../../theme';
import AuthFailure from '../auth/AuthFailure';
import { useAuthForm } from '../auth/useAuthForm';

export default function ChangePasswordScreen({ navigation }: RootScreenProps<'ChangePassword'>) {
  const username = useUser()?.username ?? '';
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  // 입력하는 도중에는 오류를 띄우지 않고, 칸을 벗어난 뒤부터 보여 줍니다.
  const [touched, setTouched] = useState({ next: false, confirm: false });
  const nextField = useRef<TextFieldRef>(null);
  const confirmField = useRef<TextFieldRef>(null);
  const { submitting, failure, submit } = useAuthForm(() => {
    if (navigation.isFocused()) navigation.goBack();
    Alert.alert('비밀번호를 바꿨어요', '다른 기기에서는 새 비밀번호로 다시 로그인해 주세요.', [{ text: '확인' }]);
  }, { offerClaim: false });
  const nextError = newPasswordError(next, username);
  const confirmError = confirm === next ? undefined : '새 비밀번호와 같게 입력해 주세요.';
  const ready = current.length > 0 && !nextError && !confirmError;

  function save() {
    if (ready) submit(() => api.changePassword(current, next));
  }

  return (
    <StepScreen
      scrollTopOn={failure}
      header={<TopBar leading="back" onLeadingPress={navigation.goBack} />}
      footer={<Button label={submitting ? '바꾸는 중' : '비밀번호 바꾸기'} onPress={save} disabled={!ready || submitting} />}
    >
      <PageTitle title="비밀번호 바꾸기" caption="바꾸면 이 휴대폰을 뺀 다른 기기에서는 로그아웃돼요." />
      <AuthFailure failure={failure} />
      <View style={styles.fields}>
        <TextField
          label="지금 비밀번호" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none"
          textContentType="password" autoComplete="current-password" returnKeyType="next" maxLength={128}
          onSubmitEditing={() => nextField.current?.focus()} submitBehavior="submit"
        />
        <TextField
          ref={nextField} label="새 비밀번호" helper="8자 이상, 아이디나 흔한 비밀번호는 쓸 수 없어요"
          error={touched.next ? nextError : undefined} value={next} onChangeText={setNext}
          onBlur={() => setTouched(state => ({ ...state, next: true }))}
          secureTextEntry autoCapitalize="none" textContentType="newPassword" autoComplete="new-password" returnKeyType="next"
          maxLength={128} onSubmitEditing={() => confirmField.current?.focus()} submitBehavior="submit"
        />
        <TextField
          ref={confirmField} label="새 비밀번호 확인" error={touched.confirm ? confirmError : undefined} value={confirm}
          onChangeText={setConfirm} onBlur={() => setTouched(state => ({ ...state, confirm: true }))}
          secureTextEntry autoCapitalize="none" textContentType="newPassword" autoComplete="new-password" returnKeyType="done"
          maxLength={128} onSubmitEditing={save}
        />
      </View>
      <NoticeCard title="비밀번호 찾기는 아직 없어요" description="새 비밀번호를 잊으면 계정을 되찾을 수 없으니 꼭 기억해 주세요." />
    </StepScreen>
  );
}

const styles = StyleSheet.create({ fields: { gap: spacing.md } });
