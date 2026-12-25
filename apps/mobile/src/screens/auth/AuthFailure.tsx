// 로그인이나 가입이 안 된 이유입니다. 운동을 저장하려던 중이고 서버에 닿지 못했다면 휴대폰에 보관하는 길도 함께 보여 줍니다.
import { useEffect } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { AppText, Button, NoticeCard } from '../../components/ui';
import { spacing } from '../../theme';

type Props = { failure: { message: string; unreachable: boolean } | null; onKeepOnPhone?: () => void };

export default function AuthFailure({ failure, onKeepOnPhone }: Props) {
  // 화면을 보지 않는 사용자에게도 실패를 바로 읽어 줍니다.
  useEffect(() => {
    if (failure) AccessibilityInfo.announceForAccessibility(failure.message);
  }, [failure]);

  if (!failure) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="callout" color="danger" accessibilityRole="alert">{failure.message}</AppText>
      {failure.unreachable && onKeepOnPhone ? (
        <>
          <NoticeCard title="방금 한 운동은 잃지 않아요" description="휴대폰에 보관했다가 다음에 로그인하면 계정으로 옮길 수 있어요." />
          <Button size="M" kind="outline" label="휴대폰에 보관하기" onPress={onKeepOnPhone} />
        </>
      ) : null}
    </View>
  );
}
