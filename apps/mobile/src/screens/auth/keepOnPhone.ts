// 저장하려고 로그인하다 서버에 닿지 못했을 때, 기록을 휴대폰에 보관하도록 운동 화면으로 돌아갑니다.
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { AuthWorkout, RootStackParamList } from '../../navigation/types';

export function keepOnPhone(navigation: NativeStackNavigationProp<RootStackParamList>, { plan, video }: AuthWorkout) {
  if (video) navigation.popTo('VideoAnalysis', { plan, keepOnPhone: true });
  else navigation.popTo('LiveWorkout', { plan, keepOnPhone: true });
}
