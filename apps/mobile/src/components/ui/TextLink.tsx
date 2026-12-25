// 주요 버튼 아래에 두는 글자 링크입니다. 중요도가 낮은 선택에 씁니다.
import { Pressable, StyleSheet } from 'react-native';

import { size } from '../../theme';
import AppText from './AppText';

export default function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <AppText variant="calloutBold" color="accent" center>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
});
