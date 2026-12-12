// 글자 스타일입니다. 글꼴은 기기 기본 글꼴을 쓰고, 굵기는 400, 500, 700만 씁니다.
import type { TextStyle } from 'react-native';

function style(fontSize: number, fontWeight: '400' | '500' | '700', lineRatio: number, trackingPercent = -1): TextStyle {
  return {
    fontSize,
    fontWeight,
    lineHeight: Math.round(fontSize * lineRatio),
    letterSpacing: (fontSize * trackingPercent) / 100,
  };
}

export const typography = {
  // 카메라 화면의 반복 수처럼 멀리서 읽는 숫자입니다.
  count: style(56, '700', 1.1, -2),
  display: style(36, '700', 1.2, -2),
  titleL: style(28, '700', 1.3, -2),
  titleM: style(24, '700', 1.35, -2),
  headline: style(17, '700', 1.4),
  body: style(15, '400', 1.45),
  bodyMedium: style(15, '500', 1.45),
  bodyBold: style(15, '700', 1.45),
  button: style(16, '700', 1.4),
  callout: style(14, '500', 1.45),
  calloutBold: style(14, '700', 1.45),
  caption: style(13, '500', 1.45),
  captionBold: style(13, '700', 1.45),
  label: style(12, '500', 1.4),
  labelBold: style(12, '700', 1.4),
  tab: style(11, '500', 1.3),
} as const;

export type TypographyName = keyof typeof typography;
