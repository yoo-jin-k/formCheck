// 앱의 첫 화면입니다. 지금은 카메라 관절 인식 사전 시험 화면만 보여 줍니다.
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import PoseCheckScreen from './src/screens/PoseCheckScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <PoseCheckScreen />
    </SafeAreaProvider>
  );
}
