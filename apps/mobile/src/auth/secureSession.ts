// 로그인 정보를 아이폰 키체인에 보관합니다. 비밀번호는 저장하지 않고, 서버가 준 리프레시 토큰과 사용자만 둡니다.
import * as SecureStore from 'expo-secure-store';

import { storage } from '../storage/storage';

type StoredSession = { refreshToken: string; user: { id: string; username: string } };

const sessionKey = 'formcheck.session.v1';
const installedKey = 'formcheck.installed.v1';
// 다른 기기로 복원한 백업에는 로그인 정보가 따라가지 않게 합니다.
const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

// 키체인은 앱을 지워도 남습니다. 다시 설치한 뒤 이전 로그인이 저절로 살아나지 않도록 첫 실행 때 비웁니다.
function load(): StoredSession | null {
  try {
    if (storage.getItem(installedKey) === null) {
      SecureStore.setItem(sessionKey, '', options);
      storage.setItem(installedKey, 'true');
      return null;
    }
    const saved = SecureStore.getItem(sessionKey, options);
    return saved ? JSON.parse(saved) as StoredSession : null;
  } catch {
    return null;
  }
}

// 저장하지 못해도 지금 로그인은 쓸 수 있고, 앱을 다시 켜면 로그인만 다시 하면 됩니다.
function save(session: StoredSession | null) {
  try {
    SecureStore.setItem(sessionKey, session ? JSON.stringify(session) : '', options);
  } catch {
    console.warn('로그인 정보를 휴대폰에 저장하지 못했습니다.');
  }
}

export const secureSession = { load, save };
