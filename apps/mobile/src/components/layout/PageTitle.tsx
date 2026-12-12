// 탭 화면 맨 위의 큰 제목입니다.
import { StyleSheet, View } from 'react-native';

import { spacing } from '../../theme';
import { AppText } from '../ui';

export default function PageTitle({ title, caption }: { title: string; caption?: string }) {
  return (
    <View style={styles.title}>
      {caption ? <AppText variant="caption" color="textSecondary">{caption}</AppText> : null}
      <AppText variant="titleL" accessibilityRole="header">{title}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({ title: { gap: spacing.xxs } });
