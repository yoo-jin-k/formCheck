// 한 단계씩 진행하는 화면의 틀입니다. 위에는 상단 바, 가운데는 스크롤되는 내용, 아래에는 고정된 버튼을 둡니다.
import { useEffect, useRef } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '../../theme';

// scrollTopOn에 새 값이 들어오면 맨 위로 올립니다. 위쪽에 나타난 오류 문구를 놓치지 않게 할 때 씁니다.
type Props = { header: ReactNode; children: ReactNode; footer?: ReactNode; scrollTopOn?: unknown };

export default function StepScreen({ header, children, footer, scrollTopOn }: Props) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (scrollTopOn) scroll.current?.scrollTo({ y: 0 });
  }, [scrollTopOn]);

  return (
    <SafeAreaView style={styles.screen}>
      {header}
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl },
  footer: { gap: spacing.xxs, paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xs },
});
