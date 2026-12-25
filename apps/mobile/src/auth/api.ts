// 앱 전체가 함께 쓰는 서버 연결과 로그인 상태입니다.
import { useSyncExternalStore } from 'react';

import { createApiClient } from '@formcheck/core/api-client.js';

import { secureSession } from './secureSession';

export type User = { id: string; username: string };

// 응답이 없을 때 저장 버튼이나 로그인 화면이 오래 멈춰 있지 않게 합니다. 단위는 밀리초입니다.
const requestTimeout = 15_000;

async function fetchWithTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), requestTimeout);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// 주소는 빌드할 때 EXPO_PUBLIC_API_BASE_URL로 정합니다. 비어 있으면 모든 요청이 연결 실패로 처리됩니다.
export const api = createApiClient({
  baseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
  fetch: fetchWithTimeout as never,
  sessionStore: secureSession as never,
});

export const currentUser = () => api.user as User | null;

export function useUser(): User | null {
  return useSyncExternalStore(listener => {
    const unsubscribe = api.subscribe(listener);
    return () => { unsubscribe(); };
  }, currentUser);
}
