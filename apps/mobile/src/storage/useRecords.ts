// 저장된 기록 목록입니다. 저장, 동기화, 로그인으로 목록이 바뀌면 화면도 함께 바뀝니다.
import { useMemo } from 'react';

import { useUser } from '../auth/api';
import { recordStore, useRecordVersion } from './sync';

export function useRecords() {
  const version = useRecordVersion();
  const owner = useUser()?.id ?? null;
  // version은 저장소 내용이 바뀌었다는 신호입니다.
  return useMemo(() => recordStore.visible(owner), [owner, version]);
}

// 계정에 아직 들어가지 않은 기록의 수입니다.
export function useUnsentCounts() {
  const version = useRecordVersion();
  const owner = useUser()?.id;
  return useMemo(() => ({
    unowned: recordStore.unowned().length,
    pending: owner ? recordStore.pending(owner).length : 0,
    rejected: owner ? recordStore.rejected(owner).length : 0,
  }), [owner, version]);
}
