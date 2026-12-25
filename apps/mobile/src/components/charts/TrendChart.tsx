// 기록 하나마다 값 하나를 그리는 그래프입니다. 무게처럼 이어지는 변화는 선, 반복 수처럼 양은 막대로 그립니다.
// 한 그래프에는 값 하나만 그리고 축도 하나만 둡니다. 누르면 그 칸을 골라 위쪽에 값을 크게 보여 줍니다.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { colors, spacing, typography } from '../../theme';
import { nearestIndex, niceScale } from './chartScale';

type Props = {
  kind: 'line' | 'bar';
  values: (number | null)[];
  // 칸마다의 이름입니다. 날짜나 회차 번호를 씁니다. 첫 칸과 마지막 칸, 고른 칸만 아래에 보여 줍니다.
  labels: string[];
  format: (value: number) => string;
  selected: number | null;
  onSelect: (index: number) => void;
  // 주의 색으로 칠할 칸입니다(얕은 반복 등). 색만으로 구분하지 않도록 화면에 글자 설명을 함께 둡니다.
  warn?: boolean[];
  // 기준선입니다(첫 반복 = 100% 등).
  reference?: number;
  // 그래프 전체를 읽어 줄 문장입니다. 화면 읽기 기능은 그림 대신 이 문장을 읽습니다.
  accessibilityLabel: string;
};

const height = 160;
// 왼쪽은 눈금 숫자, 아래는 날짜가 들어갈 자리입니다.
const gutter = { left: 40, bottom: 22, top: 8, right: 8 };
const labelFont = typography.label.fontSize ?? 12;

export default function TrendChart({ kind, values, labels, format, selected, onSelect, warn, reference, accessibilityLabel }: Props) {
  const [width, setWidth] = useState(0);
  const scale = niceScale(reference === undefined ? values : [...values, reference], kind === 'bar');
  const plotWidth = Math.max(0, width - gutter.left - gutter.right);
  const plotHeight = height - gutter.top - gutter.bottom;
  const count = values.length;
  const slot = count ? plotWidth / count : 0;
  const x = (index: number) => gutter.left + slot * (index + 0.5);
  const y = (value: number) => gutter.top + plotHeight * (1 - (value - scale.min) / (scale.max - scale.min || 1));

  // 측정하지 못한 칸(null)에서는 선을 끊어 빈 구간이 이어진 값처럼 보이지 않게 합니다.
  let path = '';
  let drawing = false;
  values.forEach((value, index) => {
    if (value === null) { drawing = false; return; }
    path += `${drawing ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)} `;
    drawing = true;
  });

  // 막대는 칸의 70%만 칠해 이웃 막대와 떨어져 보이게 하고, 칸이 넓어도 28픽셀까지만 굵게 그립니다.
  const barWidth = Math.max(2, Math.min(28, slot * 0.7));
  // 칸이 넓으면(반복 몇 개 등) 모든 이름을 보여 줍니다. 좁으면 첫 칸과 마지막 칸, 고른 칸만 보여 주고,
  // 고른 칸과 겹칠 만큼 가까운 이름은 뺍니다.
  const showAll = slot >= 56;
  const shownLabels = new Set(showAll ? values.map((_, index) => index)
    : [0, count - 1].filter(index => selected === null || Math.abs(x(index) - x(selected)) >= 56));
  if (selected !== null) shownLabels.add(selected);

  return (
    <Pressable
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={selected === null ? undefined : { text: `${labels[selected]}, ${values[selected] === null ? '측정 없음' : format(values[selected]!)}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        const current = selected ?? (nativeEvent.actionName === 'increment' ? -1 : count);
        const next = current + (nativeEvent.actionName === 'increment' ? 1 : -1);
        if (next >= 0 && next < count) onSelect(next);
      }}
      onPress={({ nativeEvent }) => {
        const index = nearestIndex(nativeEvent.locationX - gutter.left, plotWidth, count);
        if (index >= 0) onSelect(index);
      }}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={styles.chart}
    >
      {width ? (
        <Svg width={width} height={height}>
          {scale.ticks.map(tick => (
            <Line key={`grid-${tick}`} x1={gutter.left} x2={width - gutter.right} y1={y(tick)} y2={y(tick)} stroke={colors.line} strokeWidth={1} />
          ))}
          {scale.ticks.map(tick => (
            <SvgText key={`tick-${tick}`} x={gutter.left - spacing.xxs} y={y(tick) + labelFont / 3} fontSize={labelFont} fill={colors.textSecondary} textAnchor="end">
              {format(tick)}
            </SvgText>
          ))}
          {reference !== undefined ? (
            <Line x1={gutter.left} x2={width - gutter.right} y1={y(reference)} y2={y(reference)} stroke={colors.textTertiary} strokeWidth={1} strokeDasharray="4 4" />
          ) : null}
          {selected !== null && kind === 'line' ? (
            <Line x1={x(selected)} x2={x(selected)} y1={gutter.top} y2={gutter.top + plotHeight} stroke={colors.accent} strokeWidth={1} />
          ) : null}
          {kind === 'bar' ? values.map((value, index) => {
            if (value === null) return null;
            const top = y(Math.max(value, scale.min));
            const base = y(Math.max(0, scale.min));
            const color = index === selected ? colors.accent : warn?.[index] ? colors.warn : colors.text;
            // 위쪽 끝만 4픽셀 둥글게 하고 아래는 기준선에 붙입니다.
            const barHeight = Math.max(1, base - top);
            const radius = Math.min(4, barWidth / 2, barHeight);
            const left = x(index) - barWidth / 2;
            return (
              <Path
                key={index}
                d={`M${left} ${base} V${top + radius} Q${left} ${top} ${left + radius} ${top} H${left + barWidth - radius} Q${left + barWidth} ${top} ${left + barWidth} ${top + radius} V${base} Z`}
                fill={color}
              />
            );
          }) : (
            <>
              <Path d={path} stroke={colors.text} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              {values.map((value, index) => value === null ? null : (
                <Circle
                  key={index}
                  cx={x(index)}
                  cy={y(value)}
                  r={index === selected ? 6 : 4}
                  fill={index === selected ? colors.accent : warn?.[index] ? colors.warn : colors.text}
                  stroke={colors.surface}
                  strokeWidth={2}
                />
              ))}
            </>
          )}
          {[...shownLabels].filter(index => index >= 0 && index < count).map(index => (
            <SvgText
              key={`label-${index}`}
              x={Math.min(width - gutter.right, Math.max(gutter.left, x(index)))}
              y={height - 6}
              fontSize={labelFont}
              fontWeight={index === selected ? '700' : '400'}
              fill={index === selected ? colors.text : colors.textSecondary}
              textAnchor={showAll ? 'middle' : index === 0 && index !== selected ? 'start' : index === count - 1 && index !== selected ? 'end' : 'middle'}
            >
              {labels[index]}
            </SvgText>
          ))}
          {/* 고른 칸은 누르기 쉬운 넓은 영역을 연하게 표시합니다. */}
          {selected !== null && kind === 'bar' ? (
            <Rect x={x(selected) - slot / 2} y={gutter.top} width={slot} height={plotHeight} fill={colors.accent} opacity={0.06} />
          ) : null}
        </Svg>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({ chart: { height } });
