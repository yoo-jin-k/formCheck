// 자세 인식 모델을 준비하는 동안의 안내입니다. 실패하면 이유와 다시 시도 버튼을 보여 줍니다.
import { ActivityIndicator } from 'react-native';

import { BottomPanel } from '../../../components/layout';
import { AppText, Button } from '../../../components/ui';
import { colors } from '../../../theme';
import { failureGuides } from './cameraFailure';
import type { CameraFailure } from './cameraFailure';

const loading = { title: '자세 인식 모델을 준비하고 있어요', description: '처음 한 번만 내려받고, 다음부터는 바로 시작해요.' };

export default function LoadingPanel({ failure, onRetry }: { failure: CameraFailure | null; onRetry: () => void }) {
  const { title, description } = failure ? failureGuides[failure] : loading;
  return (
    <BottomPanel>
      <AppText variant="headline">{title}</AppText>
      <AppText variant="callout" color="textSecondary">{description}</AppText>
      {failure ? <Button label="다시 시도" onPress={onRetry} /> : <ActivityIndicator color={colors.accent} />}
    </BottomPanel>
  );
}
