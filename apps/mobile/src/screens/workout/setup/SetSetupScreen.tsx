// 무게, 목표 반복, 세트 수, 휴식, 음성 안내를 정하는 화면입니다. 지난번에 쓴 값을 기본으로 채웁니다.
// 아래 버튼으로 카메라를 켜거나, 찍어 둔 영상을 불러와 셉니다. 영상은 시스템 선택 화면으로 받아 카메라 권한이 필요 없습니다.
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Section, StepScreen, TopBar } from '../../../components/layout';
import { AppText, Button, ListRow, NoticeCard, Segmented, Stepper, Toggle } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import { loadVideoChoice, loadVoiceMode, saveVideoChoice, saveVoiceMode, voiceLabels } from '../../../storage/settings';
import { bestLoad, initialPlan, rememberPlan } from '../../../storage/workouts';
import { spacing } from '../../../theme';
import { countUnit, exerciseInfo, formatCount } from '../../../workout/exerciseInfo';
import { formatLoad, isHeavy, isSuspiciousLoad, parseLoad, planLimits, takesLoad, targetLimits } from '../../../workout/plan';
import type { WorkoutPlan } from '../../../workout/types';
import { nextStep } from './nextStep';
import WeightCard from './WeightCard';

// 한 단계씩 바꾸는 설정입니다. 범위와 단위 크기는 plan.ts의 planLimits를 따르고, 목표 반복은 운동마다 다릅니다(targetLimits).
// 플랭크는 목표 반복 칸에 목표 시간(초)을 받습니다.
function planRows(exercise: WorkoutPlan['exercise']) {
  const hold = countUnit(exercise) === '초';
  return [
    { key: 'targetReps', title: hold ? '목표 시간' : '목표 반복', unit: countUnit(exercise), limits: targetLimits(exercise) },
    { key: 'targetSets', title: '세트 수', unit: '세트', limits: planLimits.targetSets },
    { key: 'restSeconds', title: '휴식 시간', unit: '초', limits: planLimits.restSeconds },
  ] as const;
}

const voiceOptions = (['off', 'count', 'full'] as const).map(value => ({ value, label: voiceLabels[value] }));

const voiceDescriptions = {
  off: '소리 없이 화면으로만 알려 줘요.',
  count: '반복 수와 휴식 종료를 소리로 알려 줘요.',
  full: '반복 수, 깊이 안내, 휴식 종료를 소리로 알려 줘요.',
} as const;

// 버틴 시간을 재는 운동(플랭크)의 음성 안내 설명입니다. 시간은 10초마다 읽습니다(voice-cues.js).
const holdVoiceDescriptions = {
  off: voiceDescriptions.off,
  count: '10초마다 버틴 시간과 휴식 종료를 소리로 알려 줘요.',
  full: '10초마다 버틴 시간, 자세 안내, 휴식 종료를 소리로 알려 줘요.',
} as const;

export default function SetSetupScreen({ navigation, route }: RootScreenProps<'SetSetup'>) {
  const { exercise } = route.params;
  const { title, countOnlyNotice, load, hold } = exerciseInfo[exercise];
  const rows = planRows(exercise);
  // 맨몸으로만 하는 운동은 무게를 묻지 않습니다. 무게는 initialPlan이 0kg(맨몸)으로 채웁니다.
  const withLoad = takesLoad(exercise);
  const [plan, setPlan] = useState(() => initialPlan(exercise));
  const [loadText, setLoadText] = useState(() => (plan.loadKg === null ? '' : String(plan.loadKg)));
  // 덤벨 운동은 기록이 없어도 0kg으로 채우므로, 지난 기록이 있을 때만 '지난번'을 보여 줍니다.
  const [previous] = useState(() => (plan.loadKg === null || (load !== 'barbell' && bestLoad(exercise) === null)
    ? undefined : `${formatLoad(plan.loadKg)}, ${formatCount(exercise, plan.targetReps)}`));
  const [best] = useState(() => bestLoad(exercise));
  const [voiceMode, setVoiceMode] = useState(loadVoiceMode);
  const [recordVideo, setRecordVideo] = useState(loadVideoChoice);
  const loadKg = parseLoad(loadText);
  // 다음 화면에서 영상 질문에 답하고 돌아오면 그 답을 스위치에 보여 줍니다.
  useFocusEffect(useCallback(() => setRecordVideo(loadVideoChoice()), []));
  const change = (values: Partial<WorkoutPlan>) => setPlan(current => ({ ...current, ...values }));

  function start(source: 'camera' | 'video') {
    if (loadKg === undefined) return;
    const next = { ...plan, loadKg };
    rememberPlan(next);
    saveVoiceMode(voiceMode);
    if (source === 'video') navigation.navigate('VideoAnalysis', { plan: next });
    else navigation.navigate(nextStep(exercise), { plan: next });
  }

  function changeRecordVideo(record: boolean) {
    saveVideoChoice(record);
    setRecordVideo(record);
  }

  function submit(source: 'camera' | 'video') {
    if (loadKg === undefined || !isSuspiciousLoad(loadKg, best)) return start(source);
    Alert.alert('입력한 무게가 맞나요?', `${loadKg}kg은 지난 최고 무게 ${best}kg보다 많이 무거워요.`, [
      { text: '다시 입력', style: 'cancel' },
      { text: '맞아요', onPress: () => start(source) },
    ]);
  }

  return (
    <StepScreen
      header={<TopBar title={title} onLeadingPress={navigation.goBack} />}
      footer={(
        <>
          <Button label="카메라 켜기" onPress={() => submit('camera')} disabled={loadKg === undefined} />
          <Button label="찍어 둔 영상 불러오기" kind="outline" onPress={() => submit('video')} disabled={loadKg === undefined} />
        </>
      )}
    >
      {withLoad ? <WeightCard text={loadText} onChangeText={setLoadText} previous={previous} dumbbell={load === 'dumbbell'} /> : null}
      {loadKg !== undefined && isHeavy(loadKg, best) && plan.restSeconds < 180 ? (
        <NoticeCard title="무거운 세트예요." description="3분 이상 쉬는 것을 권장해요." />
      ) : null}
      {countOnlyNotice ? <NoticeCard {...countOnlyNotice} /> : null}
      <View>
        {rows.map(({ key, title, unit, limits }, index) => (
          <ListRow key={key} title={title} wideTrailing last={index === rows.length - 1} trailing={
            <Stepper label={title} value={plan[key]} unit={unit} {...limits} onChange={value => change({ [key]: value })} />
          } />
        ))}
      </View>
      <Section title="음성 안내">
        <View style={styles.voice}>
          <Segmented options={voiceOptions} value={voiceMode} onChange={setVoiceMode} />
          <AppText variant="caption" color="textSecondary">{hold ? holdVoiceDescriptions[voiceMode]
            : countOnlyNotice && voiceMode === 'full' ? '반복 수, 준비 안내, 휴식 종료를 소리로 알려 줘요.' : voiceDescriptions[voiceMode]}</AppText>
        </View>
      </Section>
      {/* 아직 묻지 않았으면 다음 화면에서 설명과 함께 묻습니다. */}
      {recordVideo === null ? null : (
        <ListRow
          title="영상으로 남기기"
          caption="소리 없이 촬영하고, 운동이 끝나면 저장할지 물어봐요. 저장하지 않으면 지워요."
          last
          trailing={<Toggle label="영상으로 남기기" value={recordVideo} onChange={changeRecordVideo} />}
        />
      )}
    </StepScreen>
  );
}

const styles = StyleSheet.create({ voice: { gap: spacing.xs } });
