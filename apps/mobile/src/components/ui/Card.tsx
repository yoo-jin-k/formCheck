// 회색 바탕 카드입니다. 안 여백과 모서리를 한곳에서 정합니다.
import { StyleSheet, View } from 'react-native';
import type { ViewProps } from 'react-native';

import { colors, radius, spacing } from '../../theme';

export default function Card({ style, ...rest }: ViewProps) {
  return <View {...rest} style={[styles.card, style]} />;
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, borderRadius: radius.xl, backgroundColor: colors.surface },
});
