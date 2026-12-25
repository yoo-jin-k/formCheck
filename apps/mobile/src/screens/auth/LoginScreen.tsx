// 로그인 화면입니다. 내 정보에서 열거나, 로그인 없이 운동을 마치고 저장할 때 엽니다.
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '../../auth/api';
import { PageTitle, StepScreen, TopBar } from '../../components/layout';
import { Button, TextField, TextLink } from '../../components/ui';
import type { TextFieldRef } from '../../components/ui/TextField';
import type { RootScreenProps } from '../../navigation/types';
import { spacing } from '../../theme';
import AuthFailure from './AuthFailure';
import { keepOnPhone } from './keepOnPhone';
import { useAuthForm } from './useAuthForm';

export default function LoginScreen({ navigation, route }: RootScreenProps<'Login'>) {
  const workout = route.params?.workout;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const passwordField = useRef<TextFieldRef>(null);
  const { submitting, failure, submit } = useAuthForm(() => {
    // 기다리는 동안 이미 닫았다면 다른 화면을 닫지 않습니다.
    if (navigation.isFocused()) navigation.goBack();
  });
  const ready = username.trim().length > 0 && password.length > 0;

  function login() {
    if (ready) submit(() => api.login(username, password));
  }

  return (
    <StepScreen
      scrollTopOn={failure}
      header={<TopBar leading="close" onLeadingPress={navigation.goBack} />}
      footer={(
        <>
          <Button label={submitting ? '로그인하는 중' : '로그인'} onPress={login} disabled={!ready || submitting} />
          <TextLink label="처음이에요, 회원가입" onPress={() => { if (!submitting) navigation.replace('Signup', route.params); }} />
        </>
      )}
    >
      <PageTitle
        title="로그인"
        caption={workout ? '로그인하면 방금 한 운동을 저장해요.' : '기록을 계정에 저장하면 휴대폰을 바꿔도 남아요.'}
      />
      <AuthFailure
        failure={failure}
        onKeepOnPhone={workout && (() => keepOnPhone(navigation, workout))}
      />
      <View style={styles.fields}>
        <TextField
          label="아이디" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false}
          keyboardType="ascii-capable" textContentType="username" autoComplete="username" returnKeyType="next" maxLength={64}
          onSubmitEditing={() => passwordField.current?.focus()} submitBehavior="submit"
        />
        <TextField
          ref={passwordField} label="비밀번호" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
          textContentType="password" autoComplete="current-password" returnKeyType="done" maxLength={128} onSubmitEditing={login}
        />
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({ fields: { gap: spacing.md } });
