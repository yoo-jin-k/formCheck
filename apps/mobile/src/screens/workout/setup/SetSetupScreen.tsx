// 무게, 목표 반복, 세트 수, 휴식, 음성 안내를 정하는 화면입니다. 지난번에 쓴 값을 기본으로 채웁니다.
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Section, StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, ListRow, NoticeCard, Segmented, Stepper } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import { loadVoiceMode, saveVoiceMode, voiceLabels } from '../../../storage/settings';
import { bestLoad, initialPlan, rememberPlan } from '../../../storage/workouts';
import { spacing } from '../../../theme';
import { formatLoad, isHeavy, isSuspiciousLoad, parseLoad, planLimits } from '../../../workout/plan';
import type { WorkoutPlan } from '../../../workout/types';
import { nextStep } from './nextStep';
import WeightCard from './WeightCard';

// 한 단계씩 바꾸는 설정입니다. 범위와 단위 크기는 plan.ts의 planLimits를 따릅니다.
const planRows = [
  { key: 'targetReps', title: '목표 반복', unit: '회' },
  { key: 'targetSets', title: '세트 수', unit: '세트' },
  { key: 'restSeconds', title: '휴식 시간', unit: '초' },
] as const;

const voiceOptions = (['off', 'count', 'full'] as const).map(value => ({ value, label: voiceLabels[value] }));

const voiceDescriptions = {
  off: '소리 없이 화면으로만 알려 줘요.',
  count: '반복 수와 휴식 종료를 소리로 알려 줘요.',
  full: '반복 수, 깊이 안내, 휴식 종료를 소리로 알려 줘요.',
} as const;

export default function SetSetupScreen({ navigation }: RootScreenProps<'SetSetup'>) {
  const [plan, setPlan] = useState(initialPlan);
  const [loadText, setLoadText] = useState(() => (plan.loadKg === null ? '' : String(plan.loadKg)));
  const [previous] = useState(() => (plan.loadKg === null ? undefined : `${formatLoad(plan.loadKg)}, ${plan.targetReps}회`));
  const [best] = useState(bestLoad);
  const [voiceMode, setVoiceMode] = useState(loadVoiceMode);
  const loadKg = parseLoad(loadText);
  const change = (values: Partial<WorkoutPlan>) => setPlan(current => ({ ...current, ...values }));

  function start() {
    if (loadKg === undefined) return;
    const next = { ...plan, loadKg };
    rememberPlan(next);
    saveVoiceMode(voiceMode);
    navigation.navigate(nextStep(), { plan: next });
  }

  function submit() {
    if (loadKg === undefined || !isSuspiciousLoad(loadKg, best)) return start();
    Alert.alert('입력한 무게가 맞나요?', `${loadKg}kg은 지난 최고 무게 ${best}kg보다 많이 무거워요.`, [
      { text: '다시 입력', style: 'cancel' },
      { text: '맞아요', onPress: start },
    ]);
  }

  return (
    <StepScreen
      header={<TopBar title="백스쿼트" onLeadingPress={navigation.goBack} />}
      footer={<Button label="카메라 켜기" onPress={submit} disabled={loadKg === undefined} />}
    >
      <WeightCard text={loadText} onChangeText={setLoadText} previous={previous} />
      {loadKg !== undefined && isHeavy(loadKg, best) && plan.restSeconds < 180 ? (
        <NoticeCard title="무거운 세트예요." description="3분 이상 쉬는 것을 권장해요." />
      ) : null}
      <View>
        {planRows.map(({ key, title, unit }, index) => (
          <ListRow key={key} title={title} wideTrailing last={index === planRows.length - 1} trailing={
            <Stepper label={title} value={plan[key]} unit={unit} {...planLimits[key]} onChange={value => change({ [key]: value })} />
          } />
        ))}
      </View>
      <Section title="음성 안내">
        <View style={styles.voice}>
          <Segmented options={voiceOptions} value={voiceMode} onChange={setVoiceMode} />
          <AppText variant="caption" color="textSecondary">{voiceDescriptions[voiceMode]}</AppText>
        </View>
      </Section>
    </StepScreen>
  );
}

const styles = StyleSheet.create({ voice: { gap: spacing.xs } });
