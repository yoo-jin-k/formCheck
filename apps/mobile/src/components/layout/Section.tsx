// 제목이 있는 화면 묶음입니다. 제목과 내용 사이 간격을 같게 유지합니다.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '../../theme';
import { AppText } from '../ui';

export default function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="headline" accessibilityRole="header">{title}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
