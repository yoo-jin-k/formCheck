// 반복(회차)과 판정을 멈춘 구간의 목록입니다. 누르면 위쪽 영상이 그 구간을 반복 재생합니다.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Badge } from '../../../components/ui';
import { colors, size, spacing } from '../../../theme';
import type { ReviewHold, ReviewRepetition } from '../../../workout/videoReview';
import { formatClock } from '../../../workout/videoReview';

export type ReviewSelection = { kind: 'repetition'; number: number } | { kind: 'hold'; index: number } | null;

type Props = {
  repetitions: ReviewRepetition[];
  holds: ReviewHold[];
  selection: ReviewSelection;
  onSelect: (selection: ReviewSelection) => void;
  angleLabel: string;
};

function repetitionCaption(item: ReviewRepetition, angleLabel: string): string {
  const parts = [`${formatClock(item.start)}부터`];
  if (item.depthRatio !== null) parts.push(`깊이 ${Math.round(item.depthRatio * 100)}%`);
  if (item.angle !== null) parts.push(`${angleLabel} ${Math.round(item.angle)}°`);
  return parts.join(', ');
}

export default function RepetitionList({ repetitions, holds, selection, onSelect, angleLabel }: Props) {
  return (
    <View>
      {repetitions.map(item => {
        const selected = selection?.kind === 'repetition' && selection.number === item.number;
        return (
          <Row
            key={`repetition-${item.number}`}
            title={`${item.number}회차`}
            caption={repetitionCaption(item, angleLabel)}
            badge={item.shallow ? <Badge label="얕음" kind="warn" /> : item.deep ? <Badge label="더 깊음" kind="warn" /> : null}
            selected={selected}
            onPress={() => onSelect({ kind: 'repetition', number: item.number })}
          />
        );
      })}
      {holds.map((hold, index) => (
        <Row
          key={`hold-${index}`}
          title={hold.label}
          caption={`${formatClock(hold.start)}부터 ${Math.max(1, Math.round(hold.end - hold.start))}초 동안 세지 않았어요`}
          badge={<Badge label="판정 멈춤" />}
          selected={selection?.kind === 'hold' && selection.index === index}
          onPress={() => onSelect({ kind: 'hold', index })}
        />
      ))}
    </View>
  );
}

type RowProps = { title: string; caption: string; badge: ReactNode; selected: boolean; onPress: () => void };

function Row({ title, caption, badge, selected, onPress }: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityHint="위쪽 영상에서 이 구간을 반복 재생해요."
      onPress={onPress}
      style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}
    >
      {/* 고른 줄은 왼쪽 막대로도 표시해 색만으로 구분하지 않습니다. */}
      <View style={[styles.marker, selected && styles.markerOn]} />
      <View style={styles.texts}>
        <AppText variant={selected ? 'bodyBold' : 'bodyMedium'}>{title}</AppText>
        <AppText variant="caption" color="textSecondary">{caption}</AppText>
      </View>
      {badge}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.rowWithCaption, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm,
    paddingVertical: spacing.xs, paddingRight: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  selected: { backgroundColor: colors.surface },
  pressed: { opacity: 0.6 },
  marker: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  markerOn: { backgroundColor: colors.accent },
  texts: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
});
