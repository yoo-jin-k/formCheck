// 첫 운동 전에 한 번만, 세트 영상을 남길지 묻습니다. 답하기 전에는 녹화하지 않습니다.
import { StyleSheet, View } from 'react-native';

import { StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, Icon } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import { saveVideoChoice } from '../../../storage/settings';
import { colors, spacing } from '../../../theme';
import { nextStep } from './nextStep';

export default function VideoConsentScreen({ navigation, route }: RootScreenProps<'VideoConsent'>) {
  function answer(record: boolean) {
    saveVideoChoice(record);
    navigation.replace(nextStep(route.params.plan.exercise), route.params);
  }

  return (
    <StepScreen
      header={<TopBar onLeadingPress={navigation.goBack} />}
      footer={(
        <>
          <Button label="영상 남기기" onPress={() => answer(true)} />
          <Button kind="outline" label="기록만 하기" onPress={() => answer(false)} />
        </>
      )}
    >
      <View style={styles.intro}>
        <View style={styles.circle}><Icon name="video" size={40} /></View>
        <AppText variant="titleM" accessibilityRole="header" center>내 자세를 영상으로 남겨 볼까요?</AppText>
        <AppText color="textSecondary" center>
          세트를 하는 동안만 촬영하고, 저장할지는 운동이 끝난 뒤에 골라요. 영상은 서버로 보내지 않아요.
        </AppText>
        <AppText variant="caption" color="textSecondary" center>세트 설정에서 언제든 바꿀 수 있어요.</AppText>
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  intro: { alignItems: 'center', gap: spacing.xs, paddingTop: 64, paddingBottom: spacing.md },
  circle: {
    width: 96, height: 96, borderRadius: 48, marginBottom: spacing.md,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
});
