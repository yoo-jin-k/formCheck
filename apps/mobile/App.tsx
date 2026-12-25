// 앱의 뿌리입니다. 안전 영역, 화면 이동, 기록 동기화를 준비합니다.
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import RootNavigator from './src/navigation/RootNavigator';
import { useRecordSync } from './src/storage/sync';

export default function App() {
  useRecordSync();
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </SafeAreaProvider>
  );
}
