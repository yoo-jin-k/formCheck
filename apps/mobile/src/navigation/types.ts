// 화면 이름과 전달값의 목록입니다. 화면을 추가할 때 먼저 여기에 적으면 잘못된 이동을 타입 검사로 찾을 수 있습니다.
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { WorkoutPlan } from '../workout/types';

export type TabParamList = {
  Home: undefined;
  Records: undefined;
  Ranking: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  // 운동 흐름: 종목 선택 → 세트 설정 → (권한) → (촬영 안내) → 운동
  ExerciseSelect: undefined;
  SetSetup: undefined;
  CameraPermission: { plan: WorkoutPlan };
  CameraGuide: { plan: WorkoutPlan };
  LiveWorkout: { plan: WorkoutPlan };
  // 개발용 화면
  PoseCheck: undefined;
  ComponentCatalog: undefined;
};

export type RootScreenProps<Name extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, Name>;

declare global {
  namespace ReactNavigation {
    // useNavigation을 쓰는 모든 화면에 위 목록을 기본 타입으로 적용합니다.
    interface RootParamList extends RootStackParamList {}
  }
}
