// 자세 인식 모델을 준비하는 동안의 안내입니다. 실패하면 이유와 다시 시도 버튼을 보여 줍니다.
import { ActivityIndicator } from 'react-native';

import { BottomPanel } from '../../../components/layout';
import { AppText, Button, TextLink } from '../../../components/ui';
import { colors } from '../../../theme';
import { failureGuides } from './cameraFailure';
import type { CameraFailure } from './cameraFailure';

const loading = { title: '자세 인식 모델을 준비하고 있어요', description: '처음 한 번만 내려받고, 다음부터는 바로 시작해요.' };

type Props = {
  failure: CameraFailure | null;
  onRetry: () => void;
  // 카메라를 열지 못해도 찍어 둔 영상으로는 셀 수 있어 대안으로 보여 줍니다. 모델 준비 실패는 영상 분석도 못 하므로 보여 주지 않습니다.
  onPickVideo?: () => void;
};

export default function LoadingPanel({ failure, onRetry, onPickVideo }: Props) {
  const { title, description } = failure ? failureGuides[failure] : loading;
  return (
    <BottomPanel>
      <AppText variant="headline">{title}</AppText>
      <AppText variant="callout" color="textSecondary">{description}</AppText>
      {failure ? <Button label="다시 시도" onPress={onRetry} /> : <ActivityIndicator color={colors.accent} />}
      {failure === 'camera' && onPickVideo ? <TextLink label="찍어 둔 영상으로 세기" onPress={onPickVideo} /> : null}
    </BottomPanel>
  );
}
