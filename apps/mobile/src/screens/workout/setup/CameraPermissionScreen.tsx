// 카메라가 필요한 이유와 영상 처리 방식을 설명하고 권한을 받습니다. 이미 거절했으면 설정으로 안내합니다.
import { useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { getPermissionStatus, requestPermission } from '../../../../modules/pose-camera';
import { StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, Card, Icon, TextLink } from '../../../components/ui';
import type { IconName } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import { colors, spacing } from '../../../theme';
import { nextStep } from './nextStep';

const promises: { icon: IconName; text: string }[] = [
  { icon: 'lock', text: '영상은 이 휴대폰 안에서만 처리해요' },
  { icon: 'upload', text: '영상을 서버로 보내지 않고, 저장은 직접 골라요' },
  { icon: 'chart', text: '반복 수와 각도 같은 결과만 기록해요' },
];

export default function CameraPermissionScreen({ navigation, route }: RootScreenProps<'CameraPermission'>) {
  const [denied, setDenied] = useState(() => getPermissionStatus() === 'denied');
  const { plan } = route.params;

  // 설정 앱에서 권한을 켜고 돌아오면 버튼을 다시 누르지 않아도 이어집니다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && getPermissionStatus() === 'granted') navigation.replace(nextStep(plan.exercise), { plan });
    });
    return () => subscription.remove();
  }, [navigation, plan]);

  async function ask() {
    if (await requestPermission()) navigation.replace(nextStep(plan.exercise), { plan });
    else setDenied(true);
  }

  return (
    <StepScreen
      header={<TopBar leading="close" onLeadingPress={navigation.goBack} />}
      footer={(
        <>
          {denied
            ? <Button label="설정 열기" onPress={() => { Linking.openSettings(); }} />
            : <Button label="카메라 허용하기" onPress={ask} />}
          <TextLink label="나중에 할게요" onPress={navigation.goBack} />
        </>
      )}
    >
      <View style={styles.intro}>
        <View style={styles.circle}><Icon name={denied ? 'cameraOff' : 'camera'} size={40} /></View>
        <AppText variant="titleM" accessibilityRole="header" center>
          {denied ? '카메라 권한이 꺼져 있어요' : '카메라로 자세를 확인해요'}
        </AppText>
        <AppText color="textSecondary" center>
          {denied ? '설정에서 FormCheck의 카메라를 켜면 이어서 운동할 수 있어요.' : '반복 수를 세고 관절 위치를 찾으려면 카메라 권한이 필요해요.'}
        </AppText>
      </View>
      <Card style={styles.promises}>
        {promises.map(({ icon, text }) => (
          <View key={text} style={styles.promise}>
            <Icon name={icon} />
            <AppText variant="callout" style={styles.promiseText}>{text}</AppText>
          </View>
        ))}
      </Card>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  intro: { alignItems: 'center', gap: spacing.xs, paddingTop: 64, paddingBottom: spacing.md },
  circle: {
    width: 96, height: 96, borderRadius: 48, marginBottom: spacing.md,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
  promises: { gap: spacing.md },
  promise: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  promiseText: { flex: 1 },
});
