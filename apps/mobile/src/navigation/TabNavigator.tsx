// 하단 탭 4개입니다. 탭을 추가하거나 순서를 바꿀 때는 tabs 목록만 고칩니다.
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ComponentType } from 'react';

import { Icon } from '../components/ui';
import type { IconName } from '../components/ui';
import HomeScreen from '../screens/home/HomeScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import RankingScreen from '../screens/ranking/RankingScreen';
import RecordsScreen from '../screens/records/RecordsScreen';
import { colors, typography } from '../theme';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

const tabs: { name: keyof TabParamList; label: string; icon: IconName; component: ComponentType }[] = [
  { name: 'Home', label: '홈', icon: 'home', component: HomeScreen },
  { name: 'Records', label: '기록', icon: 'chart', component: RecordsScreen },
  { name: 'Ranking', label: '랭킹', icon: 'trophy', component: RankingScreen },
  { name: 'Profile', label: '내 정보', icon: 'user', component: ProfileScreen },
];

export default function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarLabelStyle: typography.tab,
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.line },
      }}
    >
      {tabs.map(({ name, label, icon, component }) => (
        <Tab.Screen
          key={name}
          name={name}
          component={component}
          options={{
            title: label,
            tabBarIcon: ({ focused }) => <Icon name={icon} color={focused ? 'accent' : 'textTertiary'} />,
          }}
        />
      ))}
    </Tab.Navigator>
  );
}
