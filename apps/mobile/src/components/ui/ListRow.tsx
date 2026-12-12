// 설정이나 목록의 한 줄입니다. onPress가 있을 때만 누를 수 있고 오른쪽에 화살표를 보여 줍니다.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, size, spacing, useResponsive } from '../../theme';
import AppText from './AppText';
import Icon from './Icon';
import type { IconName } from './iconPaths';

type Props = {
  title: string;
  caption?: string;
  icon?: IconName;
  value?: string;
  // 배지나 스위치처럼 글자가 아닌 요소를 오른쪽에 둘 때 씁니다.
  trailing?: ReactNode;
  // 오른쪽 요소가 넓으면 켭니다. 글자를 크게 쓸 때 제목 아래로 내려 제목이 눌리지 않게 합니다.
  wideTrailing?: boolean;
  onPress?: () => void;
  last?: boolean;
};

export default function ListRow({ title, caption, icon, value, trailing, wideTrailing = false, onPress, last = false }: Props) {
  const stacked = useResponsive().largeText && wideTrailing;
  const content = (
    <>
      {icon ? <Icon name={icon} color="textSecondary" /> : null}
      <View style={stacked ? undefined : styles.texts}>
        <AppText variant="bodyMedium">{title}</AppText>
        {caption ? <AppText variant="caption" color="textSecondary">{caption}</AppText> : null}
      </View>
      {value ? <AppText variant="callout" color="textSecondary">{value}</AppText> : null}
      {/* 배지와 스위치는 스스로 위쪽에 붙는 성질이 있어 한 번 감싸 세로 가운데에 맞춥니다. */}
      {trailing ? <View>{trailing}</View> : null}
      {onPress ? <Icon name="chevron" size={20} color="textTertiary" /> : null}
    </>
  );
  const rowStyle = [styles.row, caption ? styles.withCaption : null, stacked && styles.stacked, !last && styles.divider];
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [rowStyle, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.row, paddingVertical: spacing.xs },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: spacing.xs },
  withCaption: { minHeight: size.rowWithCaption },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { opacity: 0.6 },
  texts: { flex: 1, gap: 2 },
});
