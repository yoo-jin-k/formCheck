// 촬영 위치를 안내합니다. 정확도에 가장 큰 영향을 주는 단계라 처음에는 항상 보여 줍니다.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, Checkbox } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import { setCameraGuideHidden } from '../../../storage/settings';
import { colors, maxTextScale, spacing } from '../../../theme';
import SetupDiagram from './SetupDiagram';

const tips = [
  '휴대폰을 허리 높이에 세워 주세요',
  '몸의 옆면이 화면에 보이게 서 주세요',
  '머리부터 발끝까지 화면에 들어오게 해 주세요',
  '화면에 한 사람만 나오게 해 주세요',
  '무릎이 드러나는 옷이 잘 인식돼요',
];

export default function CameraGuideScreen({ navigation, route }: RootScreenProps<'CameraGuide'>) {
  const [hidden, setHidden] = useState(false);

  function confirm() {
    if (hidden) setCameraGuideHidden(true);
    navigation.replace('LiveWorkout', route.params);
  }

  return (
    <StepScreen
      header={<TopBar title="촬영 준비" onLeadingPress={navigation.goBack} />}
      footer={<Button label="확인했어요" onPress={confirm} />}
    >
      <SetupDiagram />
      <View style={styles.tips}>
        {tips.map((tip, index) => (
          <View key={tip} style={styles.tip}>
            <View style={styles.number}>
              <AppText variant="labelBold" color="inverse" maxFontSizeMultiplier={maxTextScale.fixed}>{index + 1}</AppText>
            </View>
            <AppText style={styles.tipText}>{tip}</AppText>
          </View>
        ))}
      </View>
      <Checkbox label="다음부터 보지 않기" checked={hidden} onChange={setHidden} />
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  tips: { gap: spacing.sm, marginTop: spacing.xs },
  tip: { flexDirection: 'row', gap: spacing.sm },
  number: {
    width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text,
  },
  tipText: { flex: 1 },
});
