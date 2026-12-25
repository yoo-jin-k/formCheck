// 기록이 계정에 안전하게 들어갔는지 알리고, 필요한 행동 하나를 보여 줍니다. 알릴 것이 없으면 아무것도 그리지 않습니다.
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';

import { useUser } from '../../auth/api';
import { claimRecords } from '../../auth/offerClaim';
import { NoticeCard } from '../../components/ui';
import { syncRecords } from '../../storage/sync';
import { useUnsentCounts } from '../../storage/useRecords';

export default function SyncNotice() {
  const navigation = useNavigation();
  const user = useUser();
  const { unowned, pending, rejected } = useUnsentCounts();
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    try {
      await syncRecords();
    } finally {
      setSending(false);
    }
  }

  if (!user) {
    return (
      <NoticeCard
        title="로그인하면 기록을 계정에 보관해요"
        description="앱을 지우거나 휴대폰을 바꿔도 남아요. 영상은 이 휴대폰에만 있어요."
        action={{ label: '로그인', onPress: () => navigation.navigate('Login') }}
      />
    );
  }
  if (unowned) {
    return (
      <NoticeCard
        title={`이 휴대폰에만 있는 기록 ${unowned}개`}
        description="로그인하기 전에 저장한 기록이에요."
        action={{ label: '계정으로 옮기기', onPress: claimRecords }}
      />
    );
  }
  if (pending) {
    return (
      <NoticeCard
        title={`아직 보내지 못한 기록 ${pending}개`}
        description="휴대폰에 보관하고 있어요. 서버에 연결되면 자동으로 보내요."
        action={{ label: sending ? '보내는 중' : '지금 보내기', onPress: send, disabled: sending }}
      />
    );
  }
  return rejected ? (
    <NoticeCard title={`서버에 저장하지 못한 기록 ${rejected}개`} description="이 휴대폰에는 남아 있어요. 앱을 지우면 사라져요." />
  ) : null;
}
