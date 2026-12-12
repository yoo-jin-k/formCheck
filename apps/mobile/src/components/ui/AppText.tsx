// 앱의 모든 글자에 쓰는 부품입니다. 글자 스타일과 색을 이름으로만 고르게 해 화면마다 값이 달라지지 않게 합니다.
import { Text } from 'react-native';
import type { TextProps } from 'react-native';

import { colors, typography } from '../../theme';
import type { ColorName, TypographyName } from '../../theme';

type Props = TextProps & { variant?: TypographyName; color?: ColorName; center?: boolean };

export default function AppText({ variant = 'body', color = 'text', center, style, ...rest }: Props) {
  // 좁은 화면이나 큰 글자에서 줄이 바뀔 때 한글 낱말 중간이 끊기지 않게 합니다.
  return (
    <Text
      lineBreakStrategyIOS="hangul-word"
      {...rest}
      style={[typography[variant], { color: colors[color] }, center && { textAlign: 'center' }, style]}
    />
  );
}
