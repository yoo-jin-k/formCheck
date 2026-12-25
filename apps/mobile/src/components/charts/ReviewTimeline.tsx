// 영상 전체 길이 위에 반복과 판정을 멈춘 구간을 표시하는 막대입니다(웹 영상 분석의 타임라인과 같은 역할).
// 위 줄은 반복이고 첫 반복보다 얕았던 반복은 주의 색, 아래 줄은 판정을 멈춘 구간입니다. 누른 위치에서 가장 가까운 구간을 고릅니다.
// 시각은 모두 영상 시작부터의 초입니다.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, size, spacing } from '../../theme';
import AppText from '../ui/AppText';

type Span = { start: number; end: number };
type Repetition = Span & { number: number; shallow: boolean };
export type TimelineSelection = { kind: 'repetition'; number: number } | { kind: 'hold'; index: number } | null;

type Props = {
  duration: number;
  repetitions: Repetition[];
  holds: Span[];
  selection: TimelineSelection;
  onSelect: (selection: TimelineSelection) => void;
  accessibilityLabel: string;
};

// 짧은 반복도 눈에 보이고 눌린 것을 알 수 있게 최소 폭(pt)을 둡니다.
const minimumWidth = 3;

function clock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export default function ReviewTimeline({ duration, repetitions, holds, selection, onSelect, accessibilityLabel }: Props) {
  const [width, setWidth] = useState(0);
  const left = (time: number) => width * Math.min(1, Math.max(0, time / (duration || 1)));
  const span = (item: Span) => ({ left: left(item.start), width: Math.max(minimumWidth, left(item.end) - left(item.start)) });

  // 누른 시각을 담은 구간, 없으면 가장 가까운 구간을 고릅니다. 반복과 멈춘 구간을 함께 봅니다.
  function pick(locationX: number) {
    if (width <= 0) return;
    const time = (locationX / width) * duration;
    const distance = (item: Span) => (time < item.start ? item.start - time : time > item.end ? time - item.end : 0);
    const candidates: { distance: number; selection: TimelineSelection }[] = [
      ...repetitions.map(item => ({ distance: distance(item), selection: { kind: 'repetition', number: item.number } as const })),
      ...holds.map((item, index) => ({ distance: distance(item), selection: { kind: 'hold', index } as const })),
    ];
    if (!candidates.length) return;
    onSelect(candidates.reduce((best, item) => (item.distance < best.distance ? item : best)).selection);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        accessible
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="구간은 아래 목록에서도 고를 수 있어요."
        onPress={({ nativeEvent }) => pick(nativeEvent.locationX)}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        style={styles.track}
      >
        <View style={styles.repetitionRow}>
          {width ? repetitions.map(item => {
            const selected = selection?.kind === 'repetition' && selection.number === item.number;
            return (
              <View
                key={`r${item.number}`}
                style={[styles.mark, span(item), { backgroundColor: selected ? colors.accent : item.shallow ? colors.warn : colors.strongLine }]}
              />
            );
          }) : null}
        </View>
        <View style={styles.holdRow}>
          {width ? holds.map((item, index) => {
            const selected = selection?.kind === 'hold' && selection.index === index;
            return <View key={`h${index}`} style={[styles.mark, span(item), { backgroundColor: selected ? colors.accent : colors.textTertiary }]} />;
          }) : null}
        </View>
      </Pressable>
      <View style={styles.axis}>
        <AppText variant="caption" color="textSecondary">{clock(0)}</AppText>
        <AppText variant="caption" color="textSecondary">{clock(duration)}</AppText>
      </View>
      <View style={styles.legend}>
        <Legend color={colors.strongLine} label="반복" />
        <Legend color={colors.warn} label="얕은 반복" />
        <Legend color={colors.textTertiary} label="판정 멈춤" />
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <AppText variant="caption" color="textSecondary">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xxs },
  // 막대 전체를 누를 수 있게 터치 높이만큼 둡니다.
  track: { minHeight: size.touch, justifyContent: 'center', gap: 4, borderRadius: radius.sm, backgroundColor: colors.surface, paddingVertical: 6 },
  repetitionRow: { height: 18 },
  holdRow: { height: 6 },
  mark: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  // 큰 글자에서는 다음 줄로 내려갑니다.
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
});
