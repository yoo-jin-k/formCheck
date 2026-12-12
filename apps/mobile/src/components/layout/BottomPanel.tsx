// 화면 아래에 붙는 흰 패널입니다. 카메라 화면의 안내와 조작 버튼을 담습니다.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '../../theme';

export default function BottomPanel({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={styles.panel}>
      <ScrollView bounces={false} contentContainerStyle={[styles.content, { paddingBottom: Math.max(bottom, spacing.lg) }]}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // 내용이 길어져도 카메라가 완전히 가려지지 않게 높이를 제한하고, 넘치는 내용은 스크롤합니다.
  panel: {
    maxHeight: '75%', overflow: 'hidden', backgroundColor: colors.background,
    borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl,
  },
  content: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
});
