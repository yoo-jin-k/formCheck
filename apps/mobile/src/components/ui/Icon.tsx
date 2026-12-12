// 선 아이콘입니다. 크기를 바꿔도 선 굵기는 화면에서 같게 보이도록 보정합니다.
import Svg, { Path } from 'react-native-svg';

import { colors, size as sizes } from '../../theme';
import type { ColorName } from '../../theme';
import { iconPaths } from './iconPaths';
import type { IconName } from './iconPaths';

const grid = 24;

type Props = { name: IconName; color?: ColorName; size?: number; strokeWidth?: number };

export default function Icon({ name, color = 'text', size = sizes.icon, strokeWidth = 1.8 }: Props) {
  // 더보기 아이콘은 점 세 개라서 굵게 그려야 보입니다.
  const width = name === 'more' ? 2.6 : strokeWidth;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${grid} ${grid}`} fill="none">
      <Path
        d={iconPaths[name]}
        stroke={colors[color]}
        strokeWidth={(width * grid) / size}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
