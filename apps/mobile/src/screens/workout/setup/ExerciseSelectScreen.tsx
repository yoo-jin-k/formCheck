// 운동 종목을 고르는 화면입니다. 종목을 추가하거나 열 때는 아래 목록만 고칩니다.
import { View } from 'react-native';

import { Section, StepScreen, TopBar } from '../../../components/layout';
import { Badge, ListRow } from '../../../components/ui';
import type { RootScreenProps } from '../../../navigation/types';

type Exercise = { name: string; caption: string; available?: boolean };

const groups: { title: string; exercises: Exercise[] }[] = [
  {
    title: '바벨 운동',
    exercises: [
      { name: '백스쿼트', caption: '옆에서 촬영, 실시간 코칭', available: true },
      { name: '데드리프트', caption: '옆에서 촬영' },
      { name: '오버헤드 프레스', caption: '옆에서 촬영' },
      { name: '벤치프레스', caption: '바닥 높이 옆에서 촬영' },
    ],
  },
  {
    title: '맨몸 운동',
    exercises: [
      { name: '푸시업', caption: '옆에서 촬영' },
      { name: '런지', caption: '옆에서 촬영, 왼발 오른발 따로 셈' },
      { name: '힙 브리지', caption: '옆에서 촬영' },
      { name: '카프 레이즈', caption: '옆에서 촬영' },
      { name: '플랭크', caption: '옆에서 촬영, 버틴 시간' },
    ],
  },
];

export default function ExerciseSelectScreen({ navigation }: RootScreenProps<'ExerciseSelect'>) {
  return (
    <StepScreen header={<TopBar title="운동 선택" leading="close" onLeadingPress={navigation.goBack} />}>
      {groups.map(({ title, exercises }) => (
        <Section key={title} title={title}>
          <View>
            {exercises.map(({ name, caption, available }, index) => (
              <ListRow
                key={name}
                title={name}
                caption={caption}
                trailing={available ? undefined : <Badge label="준비 중" />}
                onPress={available ? () => navigation.navigate('SetSetup') : undefined}
                last={index === exercises.length - 1}
              />
            ))}
          </View>
        </Section>
      ))}
    </StepScreen>
  );
}
