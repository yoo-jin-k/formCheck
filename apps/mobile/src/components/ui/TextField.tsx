// 입력칸입니다. 레이블은 항상 칸 위에 보이고, 오류가 있으면 도움말 자리에 오류 문구를 보여 줍니다.
import { useState } from 'react';
import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { colors, radius, size, spacing } from '../../theme';
import AppText from './AppText';

// 다음 입력칸으로 옮길 때 쓰는 입력칸 자체의 타입입니다.
export type TextFieldRef = ComponentRef<typeof TextInput>;

type Props = Omit<TextInputProps, 'style' | 'ref'> & { label: string; helper?: string; error?: string; ref?: Ref<TextFieldRef> };

export default function TextField({ label, helper, error, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const message = error ?? helper;
  return (
    <View style={styles.field}>
      <AppText variant="captionBold">{label}</AppText>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        // 화면을 보지 않아도 오류 이유를 알 수 있게 입력칸과 함께 읽어 줍니다.
        accessibilityHint={message}
        placeholderTextColor={colors.textTertiary}
        onFocus={event => { setFocused(true); onFocus?.(event); }}
        onBlur={event => { setFocused(false); onBlur?.(event); }}
        style={[styles.input, focused && styles.focused, error ? styles.error : null]}
      />
      {message ? <AppText variant="label" color={error ? 'danger' : 'textSecondary'}>{message}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  input: {
    minHeight: size.input, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.strongLine, backgroundColor: colors.background, color: colors.text, fontSize: 15,
  },
  focused: { borderColor: colors.accent },
  error: { borderColor: colors.danger },
});
