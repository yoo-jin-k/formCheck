// 촬영 위치를 안내합니다. 정확도에 가장 큰 영향을 주는 단계라 처음에는 항상 보여 줍니다.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, Checkbox } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import { setCameraGuideHidden } from '../../../storage/settings';
import { exerciseInfo } from '../../../workout/exerciseInfo';
import type { CameraSetup } from '../../../workout/exerciseInfo';
import { colors, maxTextScale, spacing } from '../../../theme';
import BenchDiagram from './BenchDiagram';
import SetupDiagram from './SetupDiagram';

const tips: Record<CameraSetup, string[]> = {
  front: ['휴대폰을 허리 높이에 세워 주세요', '카메라 정면에 서 주세요', '팔을 내리고 양발을 모아 시작하세요'],
  standing: [
    '휴대폰을 허리 높이에 세워 주세요',
    '몸의 옆면이 화면에 보이게 서 주세요',
    '머리부터 발끝까지 화면에 들어오게 해 주세요',
    '다른 사람보다 카메라에 가까이 서 주세요',
    '무릎이 드러나는 옷이 잘 인식돼요',
  ],
  lying: [
    '휴대폰을 벤치보다 높은 허리 높이에 세워 주세요',
    '옆에서 발 쪽으로 조금 옮겨, 바를 내렸을 때도 팔이 원판에 가리지 않게 해 주세요',
    '머리부터 무릎까지, 편 팔과 바벨까지 화면에 들어오게 해 주세요',
    '사람이나 기구가 휴대폰과 벤치 사이를 가리지 않게 해 주세요',
  ],
  floor: [
    '휴대폰을 바닥에서 무릎 높이쯤에 낮게 세워 주세요',
    '매트를 휴대폰과 나란히 놓아 몸의 옆면이 보이게 해 주세요',
    '머리부터 발끝까지, 손과 발이 모두 화면에 들어오게 해 주세요',
    '사람이나 기구가 휴대폰과 매트 사이를 가리지 않게 해 주세요',
  ],
};

export default function CameraGuideScreen({ navigation, route }: RootScreenProps<'CameraGuide'>) {
  const [hidden, setHidden] = useState(false);
  const { cameraSetup: setup, cameraTip } = exerciseInfo[route.params.plan.exercise];
  // 배치가 같은 운동끼리 같은 안내를 쓰고, 운동마다 꼭 필요한 한 가지만 덧붙입니다.
  const items = cameraTip ? [...tips[setup], cameraTip] : tips[setup];

  function confirm() {
    if (hidden) setCameraGuideHidden(setup, true);
    navigation.replace('LiveWorkout', route.params);
  }

  return (
    <StepScreen
      header={<TopBar title="촬영 준비" onLeadingPress={navigation.goBack} />}
      footer={<Button label="확인했어요" onPress={confirm} />}
    >
      {setup === 'lying' ? <BenchDiagram /> : setup === 'front' ? null : <SetupDiagram floor={setup === 'floor'} />}
      <View style={styles.tips}>
        {items.map((tip, index) => (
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
