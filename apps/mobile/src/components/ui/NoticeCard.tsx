// 아이콘과 함께 제목, 설명을 보여 주는 안내 카드입니다.
import { StyleSheet, View } from 'react-native';

import { spacing } from '../../theme';
import AppText from './AppText';
import Button from './Button';
import Card from './Card';
import Icon from './Icon';

type Props = { title: string; description: string; action?: { label: string; onPress: () => void; disabled?: boolean } };

export default function NoticeCard({ title, description, action }: Props) {
  return (
    <Card style={styles.card}>
      <Icon name="info" size={20} />
      <View style={styles.texts}>
        <AppText variant="calloutBold">{title}</AppText>
        <AppText variant="callout" color="textSecondary">{description}</AppText>
        {action ? <Button size="S" kind="outline" {...action} style={styles.action} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { flexDirection: 'row', gap: spacing.xs }, texts: { flex: 1 }, action: { alignSelf: 'flex-start', marginTop: spacing.sm } });
