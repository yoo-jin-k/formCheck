// 아이콘과 함께 제목, 설명을 보여 주는 안내 카드입니다.
import { StyleSheet, View } from 'react-native';

import { spacing } from '../../theme';
import AppText from './AppText';
import Card from './Card';
import Icon from './Icon';

export default function NoticeCard({ title, description }: { title: string; description: string }) {
  return (
    <Card style={styles.card}>
      <Icon name="info" size={20} />
      <View style={styles.texts}>
        <AppText variant="calloutBold">{title}</AppText>
        <AppText variant="callout" color="textSecondary">{description}</AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { flexDirection: 'row', gap: spacing.xs }, texts: { flex: 1 } });
