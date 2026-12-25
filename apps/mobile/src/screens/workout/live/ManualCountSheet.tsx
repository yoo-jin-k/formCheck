// 인식하지 못한 세트의 반복 수(플랭크는 버틴 시간)를 직접 입력받습니다. 0회로 저장하면 기록이 틀리므로 건너뛰면 빈 값으로 남깁니다.
import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { BottomPanel } from '../../../components/layout';
import { AppText, Button, ListRow, Stepper, TextLink } from '../../../components/ui';
import { colors } from '../../../theme';
import { countUnit } from '../../../workout/exerciseInfo';
import { targetLimits } from '../../../workout/plan';
import type { ExerciseKey } from '../../../workout/types';

type Props = { exercise: ExerciseKey; initialCount: number; onSubmit: (count: number | null) => void };

export default function ManualCountSheet({ exercise, initialCount, onSubmit }: Props) {
  const [count, setCount] = useState(initialCount);
  const hold = countUnit(exercise) === '초';
  const label = hold ? '버틴 시간' : '완료 반복';
  return (
    <Modal transparent animationType="fade" onRequestClose={() => onSubmit(null)}>
      <View style={styles.backdrop}>
        <BottomPanel>
          <AppText variant="headline" accessibilityRole="header">이 세트는 인식하지 못했어요</AppText>
          <AppText variant="callout" color="textSecondary">{`${hold ? '버틴 시간을' : '반복 수를'} 직접 입력할까요?\n직접 입력한 세트는 기록에 따로 표시돼요.`}</AppText>
          <ListRow last wideTrailing title={label} trailing={
            <Stepper label={label} value={count} unit={countUnit(exercise)} {...targetLimits(exercise)} onChange={setCount} />
          } />
          <View>
            <Button label="입력하고 저장" onPress={() => onSubmit(count)} />
            <TextLink label="건너뛰기" onPress={() => onSubmit(null)} />
          </View>
        </BottomPanel>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({ backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim } });
