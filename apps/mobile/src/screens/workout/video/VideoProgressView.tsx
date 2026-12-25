// 영상에서 관절을 찾는 동안의 화면입니다. 오래 걸릴 수 있어 진행률과 멈추기를 보여 줍니다.
import { useKeepAwake } from 'expo-keep-awake';
import { StyleSheet, View } from 'react-native';

import { PageTitle, StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, ProgressBar } from '../../../components/ui';
import { spacing } from '../../../theme';

type Props = { ratio: number; onStop: () => void };

export default function VideoProgressView({ ratio, onStop }: Props) {
  // 화면이 꺼지면 앱이 멈춰 분석도 멈추므로 이 화면에 있는 동안 화면 꺼짐을 막습니다.
  useKeepAwake();
  const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <StepScreen
      header={<TopBar leading="close" onLeadingPress={onStop} />}
      footer={<Button label="분석 멈추기" kind="outline" onPress={onStop} />}
    >
      <PageTitle title="영상에서 반복을 세는 중이에요" caption="영상은 휴대폰 밖으로 나가지 않아요. 앱을 켜 둔 채 기다려 주세요." />
      <View style={styles.progress}>
        <ProgressBar label="영상 분석 진행률" ratio={ratio} />
        <AppText variant="calloutBold" color="textSecondary">{`${percent}%`}</AppText>
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({ progress: { gap: spacing.xs } });
