// 보여 줄 내용이 없을 때 이유와 다음에 할 일을 알려 줍니다.
import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '../../theme';
import AppText from './AppText';
import Button from './Button';
import Icon from './Icon';
import type { IconName } from './iconPaths';

type Props = { icon: IconName; title: string; description: string; action?: { label: string; onPress: () => void } };

export default function EmptyState({ icon, title, description, action }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.circle}><Icon name={icon} size={32} color="textSecondary" /></View>
      <AppText variant="headline" center>{title}</AppText>
      <AppText variant="callout" color="textSecondary" center>{description}</AppText>
      {action ? <Button size="M" label={action.label} onPress={action.onPress} style={styles.action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xxl },
  circle: {
    width: 72, height: 72, borderRadius: 36, marginBottom: spacing.xs,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
  },
  action: { minWidth: 180, marginTop: spacing.md },
});
