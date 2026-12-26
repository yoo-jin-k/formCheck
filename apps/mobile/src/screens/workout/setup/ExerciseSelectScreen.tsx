// 운동 종목을 고르는 화면입니다. 종목을 추가하거나 열 때는 아래 목록만 고칩니다.
import { View } from 'react-native';

import { Section, StepScreen, TopBar } from '../../../components/layout';
import { Badge, ListRow } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';
import type { ExerciseKey } from '../../../workout/types';

// key가 있는 종목만 고를 수 있습니다. 판정 규칙(exercises.js)을 시험한 종목에만 붙입니다.
type Exercise = { name: string; caption: string; key?: ExerciseKey };

const groups: { title: string; exercises: Exercise[] }[] = [
  {
    title: '바벨 운동',
    exercises: [
      { name: '백스쿼트', caption: '옆에서 촬영, 실시간 코칭', key: 'squat' },
      { name: '데드리프트', caption: '옆에서 촬영, 횟수만 셈(시험 중)', key: 'deadlift' },
      { name: '오버헤드 프레스', caption: '옆에서 촬영, 횟수만 셈(시험 중)', key: 'press' },
      { name: '벤치프레스', caption: '발 쪽 비스듬한 옆에서 촬영, 횟수만 셈(시험 중)', key: 'bench' },
    ],
  },
  {
    title: '맨몸 운동',
    exercises: [
      { name: '푸시업', caption: '바닥 옆에서 촬영(시험 중)', key: 'pushup' },
      { name: '런지', caption: '옆에서 촬영, 양발 합쳐 셈(시험 중)', key: 'lunge' },
      { name: '힙 브리지', caption: '바닥 옆에서 촬영(시험 중)', key: 'bridge' },
      { name: '카프 레이즈', caption: '옆에서 발까지 촬영(시험 중)', key: 'calf' },
      { name: '점핑잭', caption: '정면에서 손과 발까지 촬영(시험 중)', key: 'jumpingjack' },
      { name: '윗몸일으키기', caption: '바닥 옆에서 촬영, 횟수만 셈(시험 중)', key: 'situp' },
      { name: '사이드 플랭크', caption: '가슴이 카메라를 향하게 촬영, 버틴 시간(시험 중)', key: 'sideplank' },
      { name: '플랭크', caption: '바닥 옆에서 촬영, 버틴 시간(시험 중)', key: 'plank' },
    ],
  },
];

export default function ExerciseSelectScreen({ navigation }: RootScreenProps<'ExerciseSelect'>) {
  return (
    <StepScreen header={<TopBar title="운동 선택" leading="close" onLeadingPress={navigation.goBack} />}>
      {groups.map(({ title, exercises }) => (
        <Section key={title} title={title}>
          <View>
            {exercises.map(({ name, caption, key }, index) => (
              <ListRow
                key={name}
                title={name}
                caption={caption}
                trailing={key ? undefined : <Badge label="준비 중" />}
                onPress={key ? () => navigation.navigate('SetSetup', { exercise: key }) : undefined}
                last={index === exercises.length - 1}
              />
            ))}
          </View>
        </Section>
      ))}
    </StepScreen>
  );
}
