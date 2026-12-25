// 기록 저장소와 서버 동기화를 앱에 연결합니다. 앱을 열 때, 로그인할 때, 저장할 때 실행하고 실패하면 다시 시도합니다.
import { useEffect, useSyncExternalStore } from 'react';
import { Alert, AppState } from 'react-native';

import { api, currentUser, useUser } from '../auth/api';
import { createRecordStore } from './recordStore';
import { createRecordSync } from './recordSync';
import { storage } from './storage';

export const recordStore = createRecordStore(storage);
const sync = createRecordSync({ store: recordStore, api: api as never });

// 연결이 안 될 때 다시 시도하는 간격(밀리초)입니다.
const retryDelay = 60_000;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let signingOut = false;

export async function syncRecords() {
  clearTimeout(retryTimer);
  const owner = currentUser();
  if (!owner) return 'signedOut' as const;
  const result = await sync.run();
  clearTimeout(retryTimer);
  // 앱이 화면에 없을 때는 다시 열 때 실행하므로 예약하지 않습니다.
  if (result === 'offline' && AppState.currentState === 'active') retryTimer = setTimeout(syncRecords, retryDelay);
  if (result === 'signedOut' && !currentUser() && !signingOut) {
    Alert.alert('다시 로그인해 주세요', '로그인한 지 오래되어 로그아웃됐어요. 보내지 못한 기록은 휴대폰에 그대로 있어요.', [{ text: '확인' }]);
  }
  return result;
}

// 서버에 있는 기록만 휴대폰에서 지우고, 보내지 못한 기록은 다음에 같은 계정으로 로그인할 때까지 남겨 둡니다.
export async function signOut() {
  const owner = currentUser();
  if (!owner) return;
  signingOut = true;
  try {
    await api.logout();
  } catch {
    // 서버에 닿지 못해도 이 휴대폰의 로그인 정보는 지워졌습니다.
  } finally {
    recordStore.forgetSynced(owner.id);
    signingOut = false;
  }
}

// 비밀번호를 확인한 뒤 계정을 지우고, 이 휴대폰에 있는 그 계정의 기록도 보내지 못한 것까지 지웁니다.
// 비밀번호가 틀리거나 서버에 닿지 못하면 오류를 그대로 던지고 아무것도 지우지 않습니다.
export async function deleteAccount(password: string) {
  const owner = currentUser();
  if (!owner) return;
  signingOut = true;
  try {
    await api.deleteAccount(password);
    recordStore.forgetOwner(owner.id);
  } finally {
    signingOut = false;
  }
}

// 앱의 맨 위에서 한 번만 씁니다.
export function useRecordSync() {
  const userId = useUser()?.id;
  useEffect(() => {
    if (!userId) return undefined;
    syncRecords();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') syncRecords();
      else clearTimeout(retryTimer);
    });
    return () => {
      subscription.remove();
      clearTimeout(retryTimer);
    };
  }, [userId]);
}

// 기록이 바뀔 때마다 화면을 다시 그리게 합니다.
export const useRecordVersion = () => useSyncExternalStore(recordStore.subscribe, recordStore.getVersion);
