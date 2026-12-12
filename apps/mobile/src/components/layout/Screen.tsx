// 화면의 바깥 틀입니다. 안전 영역, 좌우 여백, 세로 스크롤을 모든 화면에서 같게 맞춥니다.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Edge } from 'react-native-safe-area-context';

import { colors, spacing } from '../../theme';

// 아래쪽 안전 영역은 탭 바가 처리하므로 기본값은 위쪽만입니다. 탭 바나 헤더가 다른 화면은 edges로 바꿉니다.
export default function Screen({ children, edges = ['top'] }: { children: ReactNode; edges?: readonly Edge[] }) {
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, gap: spacing.xl, paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl },
});
