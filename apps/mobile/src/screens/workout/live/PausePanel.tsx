// 일시정지 중 할 수 있는 일입니다.
import { View } from 'react-native';

import { BottomPanel } from '../../../components/layout';
import { AppText, Button, ListRow } from '../../../components/ui';

type Props = { count: number; unit: '회' | '초'; onResume: () => void; onRestart: () => void; onFinishSet: () => void; onQuit: () => void };

export default function PausePanel({ count, unit, onResume, onRestart, onFinishSet, onQuit }: Props) {
  return (
    <BottomPanel>
      <AppText variant="headline">일시정지</AppText>
      <Button label="이어서 하기" icon="play" onPress={onResume} />
      <View>
        <ListRow icon="refresh" title="이번 세트 다시 세기" caption={`지금까지 잰 ${count}${unit}를 지우고 처음부터 해요`} onPress={onRestart} />
        <ListRow icon="check" title="세트 종료" caption="이번 세트를 마치고 결과를 봐요" onPress={onFinishSet} />
        <ListRow icon="close" title="운동 그만두기" onPress={onQuit} last />
      </View>
    </BottomPanel>
  );
}
