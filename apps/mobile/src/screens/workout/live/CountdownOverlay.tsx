// 시작 전 3초를 크게 보여 줍니다. 화면 어디를 눌러도 멈춥니다.
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui';
import { colors, maxTextScale, spacing } from '../../../theme';

export default function CountdownOverlay({ seconds, onCancel }: { seconds: number; onCancel: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${seconds}초 뒤 시작. 누르면 멈춰요`} onPress={onCancel} style={styles.overlay}>
      <View style={styles.circle}>
        <AppText variant="count" color="inverse" maxFontSizeMultiplier={maxTextScale.panel}>{seconds}</AppText>
      </View>
      <AppText variant="headline" color="inverse" center>{'숨을 들이쉬고 복압을 잡은 뒤\n시작하세요'}</AppText>
      <AppText variant="callout" color="inverse" center>화면을 누르면 멈춰요</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: spacing.xl,
    padding: spacing.lg, backgroundColor: colors.scrim,
  },
  circle: {
    width: 144, height: 144, borderRadius: 72, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.cameraControl,
  },
});
