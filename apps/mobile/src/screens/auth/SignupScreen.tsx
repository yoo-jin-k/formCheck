// 회원가입 화면입니다. 약관 동의와 만 14세 이상 확인이 있어야 가입할 수 있습니다.
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { agreedVersions, agreements } from '../../auth/agreements';
import { api } from '../../auth/api';
import { newPasswordError, usernameError } from '../../auth/rules';
import { PageTitle, Section, StepScreen, TopBar } from '../../components/layout';
import { Button, Checkbox, NoticeCard, TextField, TextLink } from '../../components/ui';
import type { TextFieldRef } from '../../components/ui/TextField';
import type { RootScreenProps } from '../../navigation/types';
import { spacing } from '../../theme';
import AuthFailure from './AuthFailure';
import { keepOnPhone } from './keepOnPhone';
import { useAuthForm } from './useAuthForm';

const consents = [
  { key: 'terms', label: '이용약관에 동의해요 (필수)' },
  { key: 'privacy', label: '개인정보 처리방침에 동의해요 (필수)' },
  { key: 'over14', label: '만 14세 이상이에요 (필수)' },
] as const;

export default function SignupScreen({ navigation, route }: RootScreenProps<'Signup'>) {
  const workout = route.params?.workout;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  // 입력하는 도중에 오류를 띄우지 않고, 칸을 벗어난 뒤부터 보여 줍니다.
  const [touched, setTouched] = useState({ username: false, password: false, confirm: false });
  const [agreed, setAgreed] = useState({ terms: false, privacy: false, over14: false });
  const passwordField = useRef<TextFieldRef>(null);
  const confirmField = useRef<TextFieldRef>(null);
  const { submitting, failure, submit } = useAuthForm(() => {
    // 기다리는 동안 이미 닫았다면 다른 화면을 닫지 않습니다.
    if (navigation.isFocused()) navigation.goBack();
  });
  const passwordProblem = newPasswordError(password, username);
  // 비밀번호 찾기가 아직 없어서, 잘못 입력한 채 가입하면 계정을 되찾을 수 없습니다. 그래서 두 번 받습니다.
  const confirmError = confirm === password ? undefined : '비밀번호와 같게 입력해 주세요.';
  const ready = !usernameError(username) && !passwordProblem && !confirmError && consents.every(({ key }) => agreed[key]);

  function signup() {
    if (ready) submit(() => api.signup(username, password, agreedVersions()));
  }

  return (
    <StepScreen
      scrollTopOn={failure}
      header={<TopBar leading="close" onLeadingPress={navigation.goBack} />}
      footer={(
        <>
          <Button label={submitting ? '가입하는 중' : '가입하기'} onPress={signup} disabled={!ready || submitting} />
          <TextLink label="이미 계정이 있어요, 로그인" onPress={() => { if (!submitting) navigation.replace('Login', route.params); }} />
        </>
      )}
    >
      <PageTitle title="회원가입" caption={workout ? '가입하면 방금 한 운동을 저장해요.' : '아이디와 비밀번호만 있으면 돼요.'} />
      <AuthFailure
        failure={failure}
        onKeepOnPhone={workout && (() => keepOnPhone(navigation, workout))}
      />
      <View style={styles.fields}>
        <TextField
          label="아이디" helper="영문, 숫자, 밑줄로 4~20자" error={touched.username ? usernameError(username) : undefined}
          value={username} onChangeText={setUsername} onBlur={() => setTouched(current => ({ ...current, username: true }))}
          autoCapitalize="none" autoCorrect={false} keyboardType="ascii-capable" textContentType="username" autoComplete="username-new"
          returnKeyType="next" maxLength={20} onSubmitEditing={() => passwordField.current?.focus()} submitBehavior="submit"
        />
        <TextField
          ref={passwordField} label="비밀번호" helper="8자 이상, 아이디나 흔한 비밀번호는 쓸 수 없어요"
          error={touched.password ? passwordProblem : undefined}
          value={password} onChangeText={setPassword} onBlur={() => setTouched(current => ({ ...current, password: true }))}
          secureTextEntry autoCapitalize="none" textContentType="newPassword" autoComplete="new-password" returnKeyType="next" maxLength={128}
          onSubmitEditing={() => confirmField.current?.focus()} submitBehavior="submit"
        />
        <TextField
          ref={confirmField} label="비밀번호 확인" error={touched.confirm ? confirmError : undefined}
          value={confirm} onChangeText={setConfirm} onBlur={() => setTouched(current => ({ ...current, confirm: true }))}
          secureTextEntry autoCapitalize="none" textContentType="newPassword" autoComplete="new-password" returnKeyType="done" maxLength={128}
        />
      </View>
      <NoticeCard title="비밀번호를 꼭 기억해 주세요" description="아직 비밀번호 찾기가 없어서 잊으면 계정을 되찾을 수 없어요." />
      <Section title="동의">
        {agreements.ready ? null : (
          <NoticeCard title="약관은 준비 중이에요" description="지금 만드는 계정은 시험용이고, 출시 전에 지워질 수 있어요." />
        )}
        <View>
          {consents.map(({ key, label }) => (
            <Checkbox key={key} label={label} checked={agreed[key]} onChange={checked => setAgreed(current => ({ ...current, [key]: checked }))} />
          ))}
        </View>
      </Section>
    </StepScreen>
  );
}

const styles = StyleSheet.create({ fields: { gap: spacing.md } });
