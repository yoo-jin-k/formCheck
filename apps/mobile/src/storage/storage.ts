// 휴대폰 안의 저장소입니다. 공용 기록 코드가 쓰는 브라우저 저장소와 같은 모양(getItem, setItem)으로 맞춥니다.
import { randomUUID } from 'expo-crypto';
import Storage from 'expo-sqlite/kv-store';

export const storage = {
  getItem: (key: string) => Storage.getItemSync(key),
  setItem: (key: string, value: string) => Storage.setItemSync(key, value),
};

// 공용 기록 코드는 브라우저의 crypto.randomUUID로 기록 번호를 만듭니다. 앱 실행 환경에는 없어서 채워 둡니다.
const runtime = globalThis as { crypto?: { randomUUID?: () => string } };
runtime.crypto ??= {};
runtime.crypto.randomUUID ??= randomUUID;
