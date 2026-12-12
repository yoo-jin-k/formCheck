// 뒤로 가기나 닫기와 제목이 있는 상단 바입니다. 하단 탭이 없는 화면에서 씁니다.
import { Pressable, StyleSheet, View } from 'react-native';

import { maxTextScale, size, spacing } from '../../theme';
import { AppText, Icon } from '../ui';

type Props = { title?: string; leading?: 'back' | 'close'; onLeadingPress: () => void; trailing?: string };

export default function TopBar({ title, leading = 'back', onLeadingPress, trailing }: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={leading === 'back' ? '뒤로' : '닫기'}
          onPress={onLeadingPress}
          style={styles.button}
        >
          <Icon name={leading} />
        </Pressable>
      </View>
      {title ? <AppText variant="headline" accessibilityRole="header" maxFontSizeMultiplier={maxTextScale.panel}>{title}</AppText> : null}
      <View style={[styles.side, styles.trailing]}>
        {trailing ? <AppText variant="calloutBold" maxFontSizeMultiplier={maxTextScale.panel}>{trailing}</AppText> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch, paddingHorizontal: spacing.lg },
  // 양옆을 같은 폭으로 두어야 제목이 화면 가운데에 옵니다.
  side: { flex: 1 },
  trailing: { alignItems: 'flex-end' },
  // 아이콘의 보이는 왼쪽 끝을 본문 여백에 맞추려고 누르는 영역만 바깥으로 넓힙니다.
  button: { width: size.touch, height: size.touch, marginLeft: -spacing.sm, alignItems: 'center', justifyContent: 'center' },
});
