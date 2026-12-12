// 켜고 끄는 설정입니다. 기기 기본 스위치를 써서 접근성과 움직임을 시스템에 맡깁니다.
import { Switch } from 'react-native';

import { colors } from '../../theme';

type Props = { label: string; value: boolean; onChange: (value: boolean) => void };

export default function Toggle({ label, value, onChange }: Props) {
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.accent, false: colors.strongLine }}
      ios_backgroundColor={colors.strongLine}
    />
  );
}
