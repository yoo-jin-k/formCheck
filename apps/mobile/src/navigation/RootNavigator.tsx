// 앱 전체의 화면 이동입니다. 탭 위에 카메라처럼 화면을 꽉 채우는 화면을 쌓습니다.
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import ComponentCatalogScreen from '../screens/catalog/ComponentCatalogScreen';
import PoseCheckScreen from '../screens/PoseCheckScreen';
import LiveWorkoutScreen from '../screens/workout/LiveWorkoutScreen';
import CameraGuideScreen from '../screens/workout/setup/CameraGuideScreen';
import CameraPermissionScreen from '../screens/workout/setup/CameraPermissionScreen';
import ExerciseSelectScreen from '../screens/workout/setup/ExerciseSelectScreen';
import SetSetupScreen from '../screens/workout/setup/SetSetupScreen';
import { colors } from '../theme';
import TabNavigator from './TabNavigator';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.line,
  },
};

export default function RootNavigator() {
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={TabNavigator} />
        <Stack.Screen name="ExerciseSelect" component={ExerciseSelectScreen} />
        <Stack.Screen name="SetSetup" component={SetSetupScreen} />
        <Stack.Screen name="CameraPermission" component={CameraPermissionScreen} />
        <Stack.Screen name="CameraGuide" component={CameraGuideScreen} />
        {/* 운동 중 화면 가장자리를 건드려 나가지 않도록 밀어서 뒤로 가기를 막습니다. */}
        <Stack.Screen name="LiveWorkout" component={LiveWorkoutScreen} options={{ gestureEnabled: false }} />
        {__DEV__ ? <Stack.Screen name="PoseCheck" component={PoseCheckScreen} /> : null}
        {__DEV__ ? (
          <Stack.Screen
            name="ComponentCatalog"
            component={ComponentCatalogScreen}
            options={{ headerShown: true, title: '공통 부품', headerBackButtonDisplayMode: 'minimal', headerTintColor: colors.text }}
          />
        ) : null}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
