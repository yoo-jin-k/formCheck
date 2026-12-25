// 로그인, 가입, 비밀번호 바꾸기 화면이 함께 쓰는 제출 처리입니다. 성공하면 원래 화면으로 돌아갑니다.
import { useRef, useState } from 'react';

import { describeAuthError } from '../../auth/rules';
import { offerClaim } from '../../auth/offerClaim';

// offerClaim은 로그인 전에 저장한 기록을 계정으로 옮길지 묻는지입니다. 이미 로그인한 상태의 화면에서는 끕니다.
export function useAuthForm(onSuccess: () => void, { offerClaim: offer = true } = {}) {
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<{ message: string; unreachable: boolean } | null>(null);
  // 빠르게 두 번 눌러도 요청은 하나만 보냅니다. 상태 값은 다음에 그릴 때 바뀌므로 따로 기억합니다.
  const busy = useRef(false);

  async function submit(request: () => Promise<unknown>) {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      await request();
      onSuccess();
      if (offer) offerClaim();
    } catch (error) {
      setFailure(describeAuthError(error));
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  return { submitting, failure, submit };
}
