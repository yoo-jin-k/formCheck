// 화면 이름과 전달값의 목록입니다. 화면을 추가할 때 먼저 여기에 적으면 잘못된 이동을 타입 검사로 찾을 수 있습니다.
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { ExerciseKey, WorkoutPlan } from '../workout/types';

export type AuthWorkout = { plan: WorkoutPlan; video?: boolean };

export type TabParamList = {
  Home: undefined;
  Records: undefined;
  Ranking: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  // 운동 흐름: 종목 선택 → 세트 설정 → (권한) → (영상 질문) → (촬영 안내) → 운동
  ExerciseSelect: undefined;
  SetSetup: { exercise: ExerciseKey };
  CameraPermission: { plan: WorkoutPlan };
  VideoConsent: { plan: WorkoutPlan };
  CameraGuide: { plan: WorkoutPlan };
  // keepOnPhone은 저장하려고 로그인하다 서버에 닿지 못해 휴대폰에 보관하기로 했다는 뜻입니다.
  LiveWorkout: { plan: WorkoutPlan; keepOnPhone?: boolean };
  // 운동 카메라 화면에서 앨범 영상을 골라 반복을 셉니다.
  VideoAnalysis: { plan: WorkoutPlan; keepOnPhone?: boolean };
  RecordDetail: { id: string };
  // exercise는 기록에 보이는 종목 이름(exerciseLabel)입니다.
  ExerciseStats: { exercise: string };
  // workout은 운동을 저장하려고 로그인하는 경우에만 있고, 돌아갈 운동 화면의 전달값입니다. video는 앨범 영상 화면에서 온 경우입니다.
  Login: { workout?: AuthWorkout } | undefined;
  Signup: { workout?: AuthWorkout } | undefined;
  // 내 정보의 계정 관리 화면입니다. 로그인한 상태에서만 엽니다.
  ChangePassword: undefined;
  DeleteAccount: undefined;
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
